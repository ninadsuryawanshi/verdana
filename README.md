# 🔍 FairScan

> **AI Fairness Auditing, Mitigation, Reporting & Monitoring Toolkit**

FairScan is a Python monorepo that provides a unified pipeline for detecting,
mitigating, and continuously monitoring bias in machine-learning models.

---

## ✨ Features

| Module | Responsibility |
|---|---|
| `scan` | Dataset ingestion, profiling, protected-attribute detection |
| `audit` | Demographic parity, equalized odds, disparate impact |
| `mitigate` | Reweighing (pre-processing), threshold optimization (post-processing) |
| `report` | HTML + PDF reports via Jinja2 & WeasyPrint; AI summaries via Claude |
| `monitor` | Continuous fairness monitoring via Celery + Redis |

---

## 🗂 Project Structure

```
fairscan/
├── fairscan/               # Main package
│   ├── __init__.py
│   ├── scan.py             # Dataset loading & profiling
│   ├── audit.py            # Fairness metric computation
│   ├── mitigate.py         # Bias mitigation strategies
│   ├── report.py           # HTML / PDF report generation
│   ├── monitor.py          # Celery tasks + Redis metric store
│   └── datasets/           # Raw / processed datasets (git-kept)
├── tests/
│   └── conftest.py         # Shared pytest fixtures
├── pyproject.toml          # Hatchling build config + dependencies
├── Makefile                # Developer workflow targets
├── .gitignore
└── README.md
```

---

## 🚀 Quick Start

### 1 · Install

```bash
# Clone the repo
git clone https://github.com/fairaudit-ai/fairscan.git
cd fairscan

# Create a virtualenv and install all dependencies (including dev extras)
make install
```

### 2 · Run an audit

```python
from fairscan.scan import load_dataset, detect_protected_attributes
from fairscan.audit import FairnessAuditor
from fairscan.report import ReportGenerator

# Load data
df = load_dataset("fairscan/datasets/my_model_outputs.csv")
protected = detect_protected_attributes(df)

# Audit
auditor = FairnessAuditor(
    df,
    label_col="label",
    prediction_col="prediction",
    protected_attributes=protected,
)
reports = auditor.run({"gender": (1, 0), "race": ("white", "black")})

# Generate report
gen = ReportGenerator(output_dir="reports/")
gen.render_html(reports, report_name="my_audit", generate_summary=True)
gen.render_pdf(reports, report_name="my_audit")
```

### 3 · Mitigate bias

```python
from fairscan.mitigate import Reweigher

rw = Reweigher(label_col="label", protected_col="gender", privileged_value=1)
rw.fit(df)
weighted_df = rw.transform(df)   # adds `_sample_weight` column
```

### 4 · Monitor continuously

```bash
# Start Redis (Docker required)
make dev-up

# Start the Celery worker
source .venv/bin/activate
celery -A fairscan.monitor worker --loglevel=info
```

```python
from fairscan.monitor import run_audit_snapshot

# Dispatch an async audit task
run_audit_snapshot.delay(
    dataset_path="fairscan/datasets/live_predictions.csv",
    label_col="label",
    prediction_col="prediction",
    protected_attributes=["gender"],
    group_map={"gender": [1, 0]},
)
```

---

## 🛠 Developer Commands

| Command | Description |
|---|---|
| `make install` | Create venv and install all dependencies |
| `make test` | Run pytest suite with coverage |
| `make lint` | Run ruff + mypy |
| `make format` | Auto-format with ruff |
| `make build` | Build wheel + sdist |
| `make clean` | Remove generated artefacts |
| `make dev-up` | Start Redis via Docker |
| `make dev-down` | Stop Redis container |

---

## 📦 Dependencies

Core: `pandas`, `numpy`, `scikit-learn`, `scipy`, `shap`, `aif360`, `fairlearn`,
`matplotlib`, `jinja2`, `weasyprint`, `anthropic`, `fastapi`, `celery[redis]`, `redis`

Dev: `pytest`, `pytest-cov`, `ruff`, `mypy`, `httpx`, `pytest-asyncio`

---

## 📄 License

MIT © FairAudit AI
