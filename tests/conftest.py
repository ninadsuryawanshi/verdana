"""
conftest.py — Shared pytest fixtures for the fairscan test suite.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest


# ---------------------------------------------------------------------------
# Sample dataframes
# ---------------------------------------------------------------------------


@pytest.fixture(scope="session")
def binary_df() -> pd.DataFrame:
    """A small, deterministic DataFrame for unit tests.

    Columns:
        - feature_1, feature_2: numeric features
        - gender: protected attribute (0 = female, 1 = male)
        - label: ground-truth binary label
        - score: model probability score
        - prediction: hard prediction (thresholded at 0.5)
    """
    rng = np.random.default_rng(42)
    n = 200
    gender = rng.integers(0, 2, size=n)
    feature_1 = rng.normal(loc=gender * 0.5, scale=1.0)
    feature_2 = rng.normal(size=n)
    label = ((feature_1 + rng.normal(scale=0.5, size=n)) > 0).astype(int)
    # Introduce slight bias: male group scores slightly higher
    score = (
        0.5 + 0.3 * gender + 0.2 * feature_1 + rng.normal(scale=0.05, size=n)
    ).clip(0, 1)
    prediction = (score >= 0.5).astype(int)

    return pd.DataFrame(
        {
            "feature_1": feature_1,
            "feature_2": feature_2,
            "gender": gender,
            "label": label,
            "score": score,
            "prediction": prediction,
        }
    )


@pytest.fixture(scope="session")
def multiclass_protected_df() -> pd.DataFrame:
    """DataFrame with a multi-value protected attribute (race: A / B / C)."""
    rng = np.random.default_rng(0)
    n = 300
    race = rng.choice(["A", "B", "C"], size=n)
    label = rng.integers(0, 2, size=n)
    prediction = rng.integers(0, 2, size=n)
    score = rng.uniform(size=n)
    return pd.DataFrame(
        {"race": race, "label": label, "prediction": prediction, "score": score}
    )


@pytest.fixture(scope="session")
def csv_path(tmp_path_factory, binary_df) -> str:
    """Write *binary_df* to a temp CSV and return the path string."""
    path = tmp_path_factory.mktemp("data") / "sample.csv"
    binary_df.to_csv(path, index=False)
    return str(path)


@pytest.fixture(scope="session")
def parquet_path(tmp_path_factory, binary_df) -> str:
    """Write *binary_df* to a temp Parquet file and return the path string."""
    path = tmp_path_factory.mktemp("data") / "sample.parquet"
    binary_df.to_parquet(path, index=False)
    return str(path)


# ---------------------------------------------------------------------------
# Audit helpers
# ---------------------------------------------------------------------------


@pytest.fixture()
def auditor(binary_df):
    """A :class:`~fairscan.audit.FairnessAuditor` wired up to *binary_df*."""
    from fairscan.audit import FairnessAuditor

    return FairnessAuditor(
        binary_df,
        label_col="label",
        prediction_col="prediction",
        protected_attributes=["gender"],
    )


@pytest.fixture()
def audit_reports(auditor):
    """Pre-computed audit reports for *binary_df*."""
    return auditor.run({"gender": (1, 0)})
