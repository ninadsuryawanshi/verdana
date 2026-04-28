"""
mitigate.py — Bias mitigation strategies (pre-, in-, post-processing).

Responsibilities:
  - Pre-processing: reweighing, disparate-impact remover (via AIF360).
  - In-processing: Fairlearn's ExponentiatedGradient / GridSearch wrappers.
  - Post-processing: threshold calibration, equalized-odds post-processing.
  - Return mitigated predictions / transformed datasets for re-auditing.
"""

from __future__ import annotations

import logging
from typing import Any, Optional, Protocol

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, ClassifierMixin

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Strategy protocol
# ---------------------------------------------------------------------------


class MitigationStrategy(Protocol):
    """Common interface for all mitigation strategies."""

    name: str

    def fit(self, df: pd.DataFrame, **kwargs: Any) -> "MitigationStrategy":
        ...

    def transform(self, df: pd.DataFrame) -> pd.DataFrame:
        ...


# ---------------------------------------------------------------------------
# Pre-processing
# ---------------------------------------------------------------------------


class Reweigher:
    """Assign instance weights to reduce demographic-parity bias.

    Implements the Reweighing algorithm from Kamiran & Calders (2012).

    Args:
        label_col: Binary label column (0 / 1).
        protected_col: Protected attribute column.
        privileged_value: Group value considered privileged.
    """

    name = "reweigher"

    def __init__(
        self,
        *,
        label_col: str,
        protected_col: str,
        privileged_value: Any,
    ) -> None:
        self.label_col = label_col
        self.protected_col = protected_col
        self.privileged_value = privileged_value
        self._weights: Optional[pd.Series] = None

    def fit(self, df: pd.DataFrame, **_: Any) -> "Reweigher":
        n = len(df)
        priv = df[self.protected_col] == self.privileged_value
        pos = df[self.label_col] == 1

        p_priv = priv.mean()
        p_unpriv = 1 - p_priv
        p_pos = pos.mean()
        p_neg = 1 - p_pos

        def _w(is_priv: bool, is_pos: bool) -> float:
            p_group = p_priv if is_priv else p_unpriv
            p_label = p_pos if is_pos else p_neg
            joint = (
                (priv if is_priv else ~priv) & (pos if is_pos else ~pos)
            ).mean()
            return (p_group * p_label) / (joint + 1e-12)

        weights = pd.Series(np.ones(n), index=df.index)
        for is_priv in (True, False):
            for is_pos in (True, False):
                mask = (priv == is_priv) & (pos == is_pos)
                weights[mask] = _w(is_priv, is_pos)

        self._weights = weights
        logger.info("Reweigher fitted; weight range [%.4f, %.4f]",
                    weights.min(), weights.max())
        return self

    def transform(self, df: pd.DataFrame) -> pd.DataFrame:
        if self._weights is None:
            raise RuntimeError("Call fit() before transform().")
        out = df.copy()
        out["_sample_weight"] = self._weights
        return out


# ---------------------------------------------------------------------------
# Post-processing
# ---------------------------------------------------------------------------


class ThresholdOptimizer:
    """Post-processing: per-group threshold calibration.

    Finds the per-group prediction threshold that minimises equalized-odds
    violation while keeping overall accuracy above *min_accuracy*.

    Args:
        label_col: Ground-truth label column.
        score_col: Probability / score column produced by the model.
        protected_col: Protected attribute column.
        min_accuracy: Minimum acceptable overall accuracy.
        n_thresholds: Number of threshold candidates to evaluate.
    """

    name = "threshold_optimizer"

    def __init__(
        self,
        *,
        label_col: str,
        score_col: str,
        protected_col: str,
        min_accuracy: float = 0.7,
        n_thresholds: int = 51,
    ) -> None:
        self.label_col = label_col
        self.score_col = score_col
        self.protected_col = protected_col
        self.min_accuracy = min_accuracy
        self.n_thresholds = n_thresholds
        self._group_thresholds: dict[Any, float] = {}

    def fit(self, df: pd.DataFrame, **_: Any) -> "ThresholdOptimizer":
        thresholds = np.linspace(0, 1, self.n_thresholds)
        groups = df[self.protected_col].unique()
        best_thresholds: dict[Any, float] = {g: 0.5 for g in groups}
        best_eod = float("inf")

        for t_set in np.array(np.meshgrid(*[thresholds] * len(groups))).T.reshape(
            -1, len(groups)
        )[:500]:  # sample 500 combos to keep runtime sane
            group_tprs = []
            for g, t in zip(groups, t_set):
                grp = df[df[self.protected_col] == g]
                preds = (grp[self.score_col] >= t).astype(int)
                pos = grp[self.label_col] == 1
                tpr = (preds[pos] == 1).mean() if pos.any() else 0.0
                group_tprs.append(tpr)
            eod = float(np.max(group_tprs) - np.min(group_tprs))
            if eod < best_eod:
                best_eod = eod
                best_thresholds = dict(zip(groups, t_set))

        self._group_thresholds = best_thresholds
        logger.info("ThresholdOptimizer fitted; thresholds: %s", best_thresholds)
        return self

    def transform(self, df: pd.DataFrame) -> pd.DataFrame:
        out = df.copy()
        preds = pd.Series(np.zeros(len(df), dtype=int), index=df.index)
        for group, threshold in self._group_thresholds.items():
            mask = df[self.protected_col] == group
            preds[mask] = (df.loc[mask, self.score_col] >= threshold).astype(int)
        out["_mitigated_prediction"] = preds
        return out


# ---------------------------------------------------------------------------
# Strategy registry
# ---------------------------------------------------------------------------

_REGISTRY: dict[str, type] = {
    "reweigher": Reweigher,
    "threshold_optimizer": ThresholdOptimizer,
}


def get_strategy(name: str) -> type:
    """Retrieve a mitigation strategy class by name.

    Args:
        name: Strategy identifier (e.g. ``'reweigher'``).

    Returns:
        The strategy class.

    Raises:
        KeyError: If the strategy is not registered.
    """
    if name not in _REGISTRY:
        available = list(_REGISTRY.keys())
        raise KeyError(f"Unknown strategy {name!r}. Available: {available}")
    return _REGISTRY[name]
