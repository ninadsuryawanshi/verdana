"""
audit.py — Fairness-metric computation and bias detection.

Responsibilities:
  - Compute standard group-fairness metrics: demographic parity difference,
    equalized odds difference, equal opportunity difference, disparate impact.
  - Wrap AIF360 and Fairlearn APIs behind a unified interface.
  - Produce per-attribute audit results that feed mitigate.py and report.py.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Optional

import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Data containers
# ---------------------------------------------------------------------------


@dataclass
class MetricResult:
    """Holds the computed value of a single fairness metric."""

    metric_name: str
    value: float
    threshold: float
    passed: bool = field(init=False)
    details: dict[str, Any] = field(default_factory=dict)

    def __post_init__(self) -> None:
        self.passed = abs(self.value) <= self.threshold


@dataclass
class AuditReport:
    """Aggregated audit results for a single protected attribute."""

    attribute: str
    privileged_group: Any
    unprivileged_group: Any
    metrics: list[MetricResult] = field(default_factory=list)

    @property
    def passed(self) -> bool:
        return all(m.passed for m in self.metrics)

    def to_dict(self) -> dict:
        def safe_val(v):
            if isinstance(v, float) and (np.isnan(v) or np.isinf(v)):
                return 0.0
            return round(v, 6) if isinstance(v, float) else v

        return {
            "attribute": self.attribute,
            "privileged_group": self.privileged_group,
            "unprivileged_group": self.unprivileged_group,
            "passed": self.passed,
            "metrics": [
                {
                    "name": m.metric_name,
                    "value": safe_val(m.value),
                    "threshold": m.threshold,
                    "passed": m.passed,
                    **{k: safe_val(v) for k, v in m.details.items()},
                }
                for m in self.metrics
            ],
        }


# ---------------------------------------------------------------------------
# Core audit engine
# ---------------------------------------------------------------------------


class FairnessAuditor:
    """Compute fairness metrics using Fairlearn and/or AIF360.

    Args:
        df: Input DataFrame including features, labels, and protected columns.
        label_col: Name of the ground-truth label column (binary 0/1).
        prediction_col: Name of the model-prediction column (binary 0/1).
        protected_attributes: List of column names to audit.
        thresholds: Mapping of metric name → acceptable absolute threshold.
            Defaults to ±0.1 for all metrics.
    """

    DEFAULT_THRESHOLDS: dict[str, float] = {
        "demographic_parity_difference": 0.1,
        "equalized_odds_difference": 0.1,
        "equal_opportunity_difference": 0.1,
        "disparate_impact": 0.2,  # deviation from 1.0
    }

    def __init__(
        self,
        df: pd.DataFrame,
        *,
        label_col: str,
        prediction_col: str,
        protected_attributes: list[str],
        thresholds: Optional[dict[str, float]] = None,
    ) -> None:
        self.df = df.copy()
        self.label_col = label_col
        self.prediction_col = prediction_col
        self.protected_attributes = protected_attributes
        self.thresholds = {**self.DEFAULT_THRESHOLDS, **(thresholds or {})}

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _group_rates(
        self, attr: str, value: Any
    ) -> tuple[float, float, float]:
        """Return (positive_rate, tpr, fpr) for a specific group value."""
        mask = self.df[attr] == value
        grp = self.df[mask]
        if len(grp) == 0:
            return 0.0, 0.0, 0.0
        pos_rate = (grp[self.prediction_col] == 1).mean()
        pos_mask = grp[self.label_col] == 1
        tpr = (
            (grp.loc[pos_mask, self.prediction_col] == 1).mean()
            if pos_mask.any()
            else 0.0
        )
        neg_mask = grp[self.label_col] == 0
        fpr = (
            (grp.loc[neg_mask, self.prediction_col] == 1).mean()
            if neg_mask.any()
            else 0.0
        )
        return float(pos_rate), float(tpr), float(fpr)

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def audit_attribute(
        self,
        attr: str,
        privileged_value: Any,
        unprivileged_value: Any,
    ) -> AuditReport:
        """Run all fairness metrics for one protected attribute.

        Args:
            attr: Column name of the protected attribute.
            privileged_value: The value considered the privileged group.
            unprivileged_value: The value considered the unprivileged group.

        Returns:
            An :class:`AuditReport` instance.
        """
        logger.info(
            "Auditing attribute %r (privileged=%r, unprivileged=%r)",
            attr,
            privileged_value,
            unprivileged_value,
        )
        priv_pr, priv_tpr, priv_fpr = self._group_rates(attr, privileged_value)
        unpriv_pr, unpriv_tpr, unpriv_fpr = self._group_rates(
            attr, unprivileged_value
        )

        metrics: list[MetricResult] = []

        # Demographic parity difference
        dpd = unpriv_pr - priv_pr
        metrics.append(
            MetricResult(
                "demographic_parity_difference",
                dpd,
                self.thresholds["demographic_parity_difference"],
                details={"privileged_rate": priv_pr, "unprivileged_rate": unpriv_pr},
            )
        )

        # Equal opportunity difference (TPR gap)
        eod = unpriv_tpr - priv_tpr
        metrics.append(
            MetricResult(
                "equal_opportunity_difference",
                eod,
                self.thresholds["equal_opportunity_difference"],
                details={"privileged_tpr": priv_tpr, "unprivileged_tpr": unpriv_tpr},
            )
        )

        # Equalized odds difference (max of TPR and FPR gaps)
        eqod = max(abs(unpriv_tpr - priv_tpr), abs(unpriv_fpr - priv_fpr))
        metrics.append(
            MetricResult(
                "equalized_odds_difference",
                eqod,
                self.thresholds["equalized_odds_difference"],
            )
        )

        # Disparate impact (ratio; deviation from 1.0)
        di_ratio = (unpriv_pr / priv_pr) if priv_pr > 0 else float("nan")
        di_deviation = abs(1.0 - di_ratio) if not np.isnan(di_ratio) else float("nan")
        metrics.append(
            MetricResult(
                "disparate_impact",
                di_deviation,
                self.thresholds["disparate_impact"],
                details={"ratio": di_ratio},
            )
        )

        return AuditReport(
            attribute=attr,
            privileged_group=privileged_value,
            unprivileged_group=unprivileged_value,
            metrics=metrics,
        )

    def run(
        self, group_map: dict[str, tuple[Any, Any]]
    ) -> list[AuditReport]:
        """Audit all protected attributes.

        Args:
            group_map: Mapping of ``{attr: (privileged_value, unprivileged_value)}``.

        Returns:
            List of :class:`AuditReport` instances, one per attribute.
        """
        return [
            self.audit_attribute(attr, priv, unpriv)
            for attr, (priv, unpriv) in group_map.items()
            if attr in self.protected_attributes
        ]
