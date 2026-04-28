import typer
import pandas as pd
import pickle
import json
from pathlib import Path
from typing import List, Optional
from rich.console import Console
from rich.table import Table
from fairscan.scan import load_dataset, scan as run_scan_logic
from fairscan.audit import FairnessAuditor
from fairscan.report import ReportGenerator

app = typer.Typer(help="FairScan — AI Fairness Auditing & Mitigation Toolkit")
console = Console()

@app.command()
def scan(
    data_path: Path = typer.Argument(..., help="Path to CSV/Parquet dataset"),
    sensitive_cols: List[str] = typer.Option(..., "--sensitive-cols", "-s", help="List of protected attributes"),
    label_col: Optional[str] = typer.Option(None, "--label-col", "-l", help="Target label column")
):
    """Run representation and proxy analysis on a dataset."""
    console.print(f"[bold indigo]Scanning dataset:[/] {data_path}")
    
    try:
        df = load_dataset(data_path)
        report = run_scan_logic(df, sensitive_cols, label_col)
        
        table = Table(title="Representation Analysis")
        table.add_column("Attribute", style="cyan")
        table.add_column("Group", style="magenta")
        table.add_column("Count", justify="right")
        table.add_column("Status", justify="center")
        
        for attr, groups in report.representation.items():
            for group, stats in groups.items():
                status = "[red]Underrepresented" if stats.get("underrepresented") else "[green]OK"
                table.add_row(attr, str(group), str(stats.get("count")), status)
        
        console.print(table)
        console.print(f"\n[bold green]Health Score:[/] {report.health_score}/100")
        
    except Exception as e:
        console.print(f"[bold red]Error:[/] {e}")
        raise typer.Exit(code=1)

@app.command()
def audit(
    data_path: Path = typer.Argument(..., help="Path to test dataset (CSV)"),
    model_path: Path = typer.Argument(..., help="Path to pickled model (.pkl)"),
    y_true_col: str = typer.Option(..., "--y-true", help="True label column name"),
    sensitive_cols: List[str] = typer.Option(..., "--sensitive-cols", "-s", help="Protected attributes"),
    output: Path = typer.Option(Path("audit_results.json"), "--output", "-o", help="Output JSON file")
):
    """Audit a model's predictions for fairness bias."""
    console.print(f"[bold indigo]Auditing model:[/] {model_path}")
    
    try:
        df = pd.read_csv(data_path)
        with open(model_path, "rb") as f:
            model = pickle.load(f)
        
        # Simple prediction wrapper
        X = df.drop(columns=[y_true_col])
        df["prediction"] = model.predict(X)
        
        auditor = FairnessAuditor(df, label_col=y_true_col, prediction_col="prediction")
        group_map = {attr: (df[attr].unique()[0], df[attr].unique()[1]) for attr in sensitive_cols if len(df[attr].unique()) >= 2}
        
        reports = auditor.run(group_map)
        results = [r.to_dict() for r in reports]
        
        with open(output, "w") as f:
            json.dump(results, f, indent=2)
            
        console.print(f"[bold green]Audit complete![/] Results saved to {output}")
        
    except Exception as e:
        console.print(f"[bold red]Error:[/] {e}")
        raise typer.Exit(code=1)

@app.command()
def report(
    results_path: Path = typer.Argument(..., help="Path to audit_results.json"),
    format: str = typer.Option("pdf", "--format", "-f", help="Report format (html or pdf)"),
    output_dir: Path = typer.Option(Path("reports"), "--output-dir", "-d", help="Directory to save the report")
):
    """Generate a visual report from audit results."""
    console.print(f"[bold indigo]Generating {format} report...[/]")
    
    try:
        with open(results_path, "r") as f:
            results = json.load(f)
            
        generator = ReportGenerator(output_dir=output_dir)
        if format.lower() == "pdf":
            path = generator.render_pdf(results, report_name="FairScan_Audit_Report")
        else:
            path = generator.render_html(results, report_name="FairScan_Audit_Report")
            
        console.print(f"[bold green]Report generated:[/] {path}")
        
    except Exception as e:
        console.print(f"[bold red]Error:[/] {e}")
        raise typer.Exit(code=1)

def main():
    app()

if __name__ == "__main__":
    main()
