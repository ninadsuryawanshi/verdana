"""
fairscan.datasets — Benchmark datasets for fairness auditing.

Provides tools to download, cache, and load common datasets used in fairness research.
"""

from __future__ import annotations

import logging
import urllib.request
from pathlib import Path
from typing import Any

import pandas as pd

logger = logging.getLogger(__name__)

# Standard cache directory
CACHE_DIR = Path.home() / ".fairscan" / "datasets"

# Dataset metadata registry
DATASETS = {
    "compas": {
        "url": "https://raw.githubusercontent.com/propublica/compas-analysis/master/compas-scores-two-years.csv",
        "sensitive_cols": ["race", "sex"],
        "label_col": "two_year_recid",
        "bias_type": "Recidivism Prediction (Criminal Justice)",
        "description": "ProPublica's COMPAS dataset for predicting recidivism.",
    },
    "adult": {
        "url": "https://archive.ics.uci.edu/ml/machine-learning-databases/adult/adult.data",
        "sensitive_cols": ["sex", "race"],
        "label_col": "income",
        "bias_type": "Income Prediction (Census)",
        "description": "UCI Adult Census Income dataset predicting income > $50K/yr.",
    },
    "german_credit": {
        "url": "https://archive.ics.uci.edu/ml/machine-learning-databases/statlog/german/german.data",
        "sensitive_cols": ["personal_status_sex", "age"], # Typically derived
        "label_col": "credit_risk",
        "bias_type": "Credit Risk (Finance)",
        "description": "UCI Statlog German Credit Data predicting good/bad credit risk.",
    },
    "meps": {
        "url": "https://raw.githubusercontent.com/IBM/AIF360/master/aif360/data/raw/meps/h181.csv", # fallback or aif360
        "sensitive_cols": ["RACE", "SEX"],
        "label_col": "UTILIZATION",
        "bias_type": "Healthcare Utilization (Medical)",
        "description": "Medical Expenditure Panel Survey (MEPS) dataset.",
    },
    "lsac": {
        "url": "https://raw.githubusercontent.com/IBM/AIF360/master/aif360/data/raw/lsac/lawschool.csv", # example URL
        "sensitive_cols": ["race1", "gender"],
        "label_col": "pass_bar",
        "bias_type": "Law School Admission (Education)",
        "description": "Law School Admission Council (LSAC) bar passage dataset.",
    },
    "folktables": {
        "url": None, # loaded via folktables library
        "sensitive_cols": ["RAC1P", "SEX"],
        "label_col": "PINCP", # depends on task
        "bias_type": "Various (Census ACS)",
        "description": "US Census American Community Survey (ACS) data via folktables.",
    }
}


def list_datasets() -> None:
    """Print all available datasets with their bias type and protected attributes."""
    print("Available FairScan Datasets:\n" + "="*40)
    for name, meta in DATASETS.items():
        print(f"Name:           {name}")
        print(f"Description:    {meta['description']}")
        print(f"Bias Type:      {meta['bias_type']}")
        print(f"Protected Cols: {', '.join(meta['sensitive_cols'])}")
        print("-" * 40)


def _download_and_cache(name: str, url: str) -> Path:
    """Download a file from a URL and cache it locally."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    file_name = url.split("/")[-1]
    # Handle files with no typical extension or same name
    if not file_name or name in ("adult", "german_credit"):
        file_name = f"{name}.csv"
        
    cache_path = CACHE_DIR / file_name
    
    if not cache_path.exists():
        logger.info("Downloading %s dataset from %s to %s", name, url, cache_path)
        try:
            urllib.request.urlretrieve(url, cache_path)
        except Exception as e:
            logger.error("Failed to download %s dataset: %s", name, e)
            raise RuntimeError(f"Could not download {name} dataset from {url}") from e
    else:
        logger.info("Using cached %s dataset at %s", name, cache_path)
        
    return cache_path


def load_dataset(name: str) -> dict[str, Any]:
    """Load a canonical dataset for fairness auditing.

    Downloads the dataset from its canonical URL, caches it in ~/.fairscan/datasets/,
    and returns it as a pandas DataFrame along with metadata.
    
    Args:
        name: Name of the dataset ('compas', 'adult', 'german_credit', 'meps', 'lsac', 'folktables').
        
    Returns:
        A dictionary containing:
            - 'df': pd.DataFrame
            - 'sensitive_cols': list[str]
            - 'label_col': str
            - 'description': str
            
    Raises:
        ValueError: If the dataset name is not supported.
    """
    if name not in DATASETS:
        raise ValueError(
            f"Unsupported dataset {name!r}. "
            f"Available datasets: {list(DATASETS.keys())}"
        )
        
    meta = DATASETS[name]
    
    if name == "folktables":
        try:
            from folktables import ACSDataSource, ACSIncome
        except ImportError as e:
            raise ImportError(
                "The 'folktables' package is required for ACS datasets. "
                "Install it with: pip install folktables"
            ) from e
            
        data_source = ACSDataSource(survey_year="2018", horizon="1-Year", survey="person")
        acs_data = data_source.get_data(states=["CA"], download=True)
        features, label, group = ACSIncome.df_to_numpy(acs_data)
        
        # Merge back to DF for standard output format
        df = pd.DataFrame(features, columns=ACSIncome.features)
        df[meta["label_col"]] = label
        
        return {
            "df": df,
            "sensitive_cols": meta["sensitive_cols"],
            "label_col": meta["label_col"],
            "description": meta["description"]
        }
        
    # Standard URL-based download
    cache_path = _download_and_cache(name, meta["url"])
    
    # Custom loading logic per dataset
    if name == "adult":
        columns = [
            "age", "workclass", "fnlwgt", "education", "education-num",
            "marital-status", "occupation", "relationship", "race", "sex",
            "capital-gain", "capital-loss", "hours-per-week", "native-country",
            "income"
        ]
        df = pd.read_csv(cache_path, names=columns, skipinitialspace=True, na_values="?")
    elif name == "german_credit":
        df = pd.read_csv(cache_path, sep=" ", header=None)
        # Note: German credit columns are usually generic V1-V21 in raw form unless parsed
        # For simplicity, returning raw if not applying full preprocessing pipeline
    else:
        df = pd.read_csv(cache_path)
        
    return {
        "df": df,
        "sensitive_cols": meta["sensitive_cols"],
        "label_col": meta["label_col"],
        "description": meta["description"]
    }

__all__ = ["load_dataset", "list_datasets"]
