# FairScan Quickstart

Get from raw data to a bias-mitigated model in 5 lines of Python:

```python
import fairscan
df = fairscan.scan.load_dataset("data.csv")
report = fairscan.scan.scan(df, sensitive_cols=["gender", "race"])
auditor = fairscan.audit.FairnessAuditor(df, label_col="target", prediction_col="pred")
mitigated_df = fairscan.mitigate.get_strategy("reweigher").fit_transform(df)
fairscan.report.ReportGenerator().render_pdf(auditor.run(), report_name="Audit")
```

## CLI Usage

```bash
# Scan a dataset for representation bias
fairscan scan data.csv --sensitive-cols gender race

# Audit a model
fairscan audit test.csv model.pkl --y-true income --sensitive-cols gender

# Generate a PDF report
fairscan report audit_results.json --format pdf
```
