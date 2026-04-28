# FairScan — Agent Context File

> **Purpose:** Token-efficient reference for AI agents working within this monorepo.
> Read this file first before exploring subdirectories. It summarises file
> responsibilities, public APIs, data contracts, and key design decisions.

---

## 📁 Repository Layout

```
FairAudit_AI/
├── fairscan/               ← Main Python package (see §Package Modules below)
│   ├── __init__.py         ← Exports __version__, __author__
│   ├── scan.py             ← Dataset I/O + profiling
│   ├── audit.py            ← Fairness metric engine
│   ├── mitigate.py         ← Bias mitigation strategies
│   ├── report.py           ← HTML / PDF report rendering
│   ├── monitor.py          ← Celery tasks + Redis metric store
│   └── datasets/           ← Raw / processed data files (gitignored; .gitkeep present)
├── tests/
│   └── conftest.py         ← Shared pytest fixtures (see §Test Fixtures)
├── pyproject.toml          ← Hatchling build + all deps + tool config
├── Makefile                ← Developer targets (install / test / lint / build)
├── .gitignore
└── README.md
```

---

## 📦 Package Modules

### `fairscan/scan.py`
**Role:** Dataset ingestion, column profiling, protected-attribute heuristics.

| Symbol | Kind | Notes |
|---|---|---|
| `PROTECTED_KEYWORDS` | `tuple[str, ...]` | Keyword list for heuristic detection |
| `load_dataset(source, *, target_col, sample_n, random_state)` | function | Returns `pd.DataFrame`. Accepts path (CSV/Parquet) or existing DataFrame |
| `detect_protected_attributes(df, *, extra_keywords)` | function | Returns `list[str]` of column names matching protected keywords |
| `profile_dataset(df)` | function | Returns `dict` with `shape`, `dtypes`, `missing`, `class_distribution`, `numeric_summary` |

---

### `fairscan/audit.py`
**Role:** Compute fairness metrics; produce structured audit results.

| Symbol | Kind | Notes |
|---|---|---|
| `MetricResult` | `@dataclass` | `metric_name`, `value`, `threshold`, `passed`, `details` |
| `AuditReport` | `@dataclass` | Wraps a list of `MetricResult`; has `.passed` property and `.to_dict()` |
| `FairnessAuditor(df, *, label_col, prediction_col, protected_attributes, thresholds)` | class | Main audit engine |
| `FairnessAuditor.audit_attribute(attr, privileged_value, unprivileged_value)` | method | Returns `AuditReport` |
| `FairnessAuditor.run(group_map)` | method | Batch audit; `group_map = {attr: (priv_val, unpriv_val)}`; returns `list[AuditReport]` |

**Metrics computed per attribute:**
- `demographic_parity_difference` — unprivileged positive rate − privileged positive rate
- `equal_opportunity_difference` — TPR gap
- `equalized_odds_difference` — max(TPR gap, FPR gap)
- `disparate_impact` — deviation of ratio from 1.0

**Default thresholds:** all `±0.1` except disparate impact `0.2`.

---

### `fairscan/mitigate.py`
**Role:** Pre- and post-processing bias mitigation strategies.

| Symbol | Kind | Notes |
|---|---|---|
| `MitigationStrategy` | `Protocol` | Interface: `name`, `fit(df)`, `transform(df)` |
| `Reweigher(*, label_col, protected_col, privileged_value)` | class | Pre-processing; adds `_sample_weight` column after `transform()` |
| `ThresholdOptimizer(*, label_col, score_col, protected_col, min_accuracy, n_thresholds)` | class | Post-processing; adds `_mitigated_prediction` column |
| `get_strategy(name)` | function | Registry lookup; valid names: `"reweigher"`, `"threshold_optimizer"` |

**Workflow:** `strategy.fit(df)` → `strategy.transform(df)` → re-audit with `FairnessAuditor`.

---

### `fairscan/report.py`
**Role:** Render audit results to HTML and PDF.

| Symbol | Kind | Notes |
|---|---|---|
| `ReportGenerator(output_dir, *, template_path, anthropic_api_key)` | class | Core renderer |
| `ReportGenerator.render_html(audit_reports, *, report_name, generate_summary)` | method | Returns `Path` to `.html` file |
| `ReportGenerator.render_pdf(audit_reports, *, report_name, generate_summary)` | method | Returns `Path` to `.pdf` file (requires WeasyPrint) |

**AI summaries:** Set `generate_summary=True` and provide `ANTHROPIC_API_KEY` env var.
Model used: `claude-3-5-sonnet-20241022`. Max tokens: 512.

**Custom templates:** Pass `template_path` pointing to a Jinja2 `.html` file.
The template receives `audit_reports` (list of `_TemplateReport`) and `executive_summary` (str).

---

### `fairscan/monitor.py`
**Role:** Continuous monitoring via Celery + Redis.

| Symbol | Kind | Notes |
|---|---|---|
| `celery_app` | `Celery` | Broker + backend = `REDIS_URL` env var (default `redis://localhost:6379/0`) |
| `MetricStore(redis_url, *, max_snapshots)` | class | Thin Redis wrapper |
| `MetricStore.push(attribute, metric_name, value, *, extra)` | method | Appends snapshot JSON to Redis list |
| `MetricStore.get_history(attribute, metric_name, *, limit)` | method | Returns list of dicts, newest first |
| `MetricStore.get_latest(attribute, metric_name)` | method | Returns latest snapshot dict or `None` |
| `run_audit_snapshot` | Celery task | Async task; dispatches via `.delay(**kwargs)` |
| `check_alerts(attribute, metric_name, threshold, *, store)` | function | Returns snapshot dict if alert triggered, else `None` |

**Redis key format:** `fairscan:metrics:<attribute>:<metric_name>`

---

## 🧪 Test Fixtures (`tests/conftest.py`)

| Fixture | Scope | Description |
|---|---|---|
| `binary_df` | `session` | 200-row `pd.DataFrame` with `feature_1`, `feature_2`, `gender`, `label`, `score`, `prediction` |
| `multiclass_protected_df` | `session` | 300-row DataFrame with `race` (A/B/C), `label`, `prediction`, `score` |
| `csv_path` | `session` | Temp CSV written from `binary_df`; returns `str` path |
| `parquet_path` | `session` | Temp Parquet written from `binary_df`; returns `str` path |
| `auditor` | `function` | `FairnessAuditor` pre-configured on `binary_df` with `gender` |
| `audit_reports` | `function` | Pre-computed `list[AuditReport]` for `gender` attribute |

---

## ⚙️ Configuration & Environment Variables

| Variable | Default | Used by |
|---|---|---|
| `REDIS_URL` | `redis://localhost:6379/0` | `monitor.py` — broker + backend |
| `ANTHROPIC_API_KEY` | *(none)* | `report.py` — AI executive summaries |

---

## 🔨 Developer Scripts (Makefile)

| Target | What it does |
|---|---|
| `make install` | Creates `.venv`, upgrades pip, installs `.[dev]` |
| `make test` | Runs `pytest -v tests/` with `--cov=fairscan` |
| `make lint` | `ruff check` + `ruff format --check` + `mypy` |
| `make format` | Auto-fix with `ruff format` + `ruff check --fix` |
| `make build` | `hatch build` → `dist/` |
| `make clean` | Removes `dist/`, `htmlcov/`, `__pycache__`, etc. |
| `make dev-up` | Starts Redis 7 via Docker on port 6379 |
| `make dev-down` | Stops and removes the Redis container |

---

## 📌 Design Decisions & Conventions

1. **No global state** — all classes accept explicit configuration in `__init__`;
   env vars are only read as defaults, never mutated.

2. **Fail-safe imports** — optional heavy dependencies (`celery`, `redis`,
   `weasyprint`, `anthropic`) are imported inside methods or guarded with
   `try/except ImportError` so the rest of the package stays importable even
   if those packages are absent.

3. **Protected attribute detection is heuristic-only** — `detect_protected_attributes`
   uses substring matching. Always verify and override via the `group_map`
   argument to `FairnessAuditor.run()`.

4. **Metric sign convention** — *difference* metrics are signed
   (unprivileged − privileged); `passed` checks `abs(value) <= threshold`.
   Disparate impact is stored as deviation from 1.0 (always ≥ 0).

5. **Celery task retry** — `run_audit_snapshot` retries up to 3 times with a
   60-second countdown on any exception.

6. **Report template context** — Jinja2 templates receive plain attribute-access
   objects (`_TemplateReport`, `_TemplateMetric`), not raw dicts, for cleaner
   template syntax.

---

## 🔮 Planned / Stub Areas

- `fairscan/api/` — FastAPI router exposing audit, mitigation, and monitor endpoints.
- `fairscan/datasets/` — Sample benchmark datasets (COMPAS, Adult Income, etc.).
- SHAP integration hooks in `report.py` (`shap` installed but not yet wired).
- AIF360 / Fairlearn in-processing strategies in `mitigate.py` (stubs present).
- `fairscan/__main__.py` — CLI entry point (`fairscan` command registered in `pyproject.toml`).

---

*Last updated: 2026-04-26*
