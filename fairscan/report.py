"""
report.py — Audit report generation (HTML + PDF).

Responsibilities:
  - Render Jinja2 HTML templates with audit results and SHAP visualisations.
  - Convert rendered HTML to PDF via WeasyPrint.
  - Optionally call the Anthropic API to generate a natural-language executive
    summary of the audit findings.
"""

from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Any, Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Template helpers
# ---------------------------------------------------------------------------

_DEFAULT_TEMPLATE = """\
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>FairScan Audit Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; color: #1a1a2e; }
    h1   { color: #16213e; border-bottom: 2px solid #e94560; padding-bottom:8px; }
    h2   { color: #0f3460; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 24px; }
    th, td { border: 1px solid #ccc; padding: 8px 12px; text-align: left; }
    th   { background: #16213e; color: #fff; }
    .pass { color: #2ecc71; font-weight: bold; }
    .fail { color: #e94560; font-weight: bold; }
  </style>
</head>
<body>
  <h1>FairScan Audit Report</h1>
  {% if executive_summary %}
  <h2>Executive Summary</h2>
  <p>{{ executive_summary }}</p>
  {% endif %}

  {% for report in audit_reports %}
  <h2>Attribute: {{ report.attribute }}</h2>
  <p>
    Privileged group: <strong>{{ report.privileged_group }}</strong> &nbsp;|&nbsp;
    Unprivileged group: <strong>{{ report.unprivileged_group }}</strong> &nbsp;|&nbsp;
    Overall: <span class="{{ 'pass' if report.passed else 'fail' }}">
      {{ 'PASS' if report.passed else 'FAIL' }}
    </span>
  </p>
  <table>
    <thead>
      <tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Result</th></tr>
    </thead>
    <tbody>
      {% for m in report.metrics %}
      <tr>
        <td>{{ m.name }}</td>
        <td>{{ '%.4f' | format(m.value | float) }}</td>
        <td>{{ m.threshold }}</td>
        <td class="{{ 'pass' if m.passed else 'fail' }}">
          {{ 'PASS' if m.passed else 'FAIL' }}
        </td>
      </tr>
      {% endfor %}
    </tbody>
  </table>
  {% endfor %}
</body>
</html>
"""


# ---------------------------------------------------------------------------
# Report generator
# ---------------------------------------------------------------------------


class ReportGenerator:
    """Generate HTML and PDF audit reports.

    Args:
        output_dir: Directory where report files are written.
        template_path: Optional path to a custom Jinja2 HTML template.
            Defaults to the built-in template.
        anthropic_api_key: If provided, generates an AI executive summary via
            the Anthropic API (requires the ``anthropic`` package).
    """

    def __init__(
        self,
        output_dir: Union[str, Path] = "./reports",  # noqa: F821
        *,
        template_path: Optional[Union[str, Path]] = None,
        gemini_api_key: Optional[str] = None,
    ) -> None:
        from jinja2 import Environment, FileSystemLoader, BaseLoader

        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.gemini_api_key = gemini_api_key or os.getenv("GEMINI_API_KEY")

        if template_path:
            tpl_path = Path(template_path)
            env = Environment(loader=FileSystemLoader(str(tpl_path.parent)))
            self._template = env.get_template(tpl_path.name)
        else:
            env = Environment(loader=BaseLoader())
            self._template = env.from_string(_DEFAULT_TEMPLATE)

    # ------------------------------------------------------------------
    # Executive summary via Google Gemini
    # ------------------------------------------------------------------

    def _generate_executive_summary(self, audit_dicts: list[dict]) -> str:
        """Call Gemini to produce a plain-English executive summary."""
        if not self.gemini_api_key:
            logger.warning("No Gemini API key; skipping executive summary.")
            return ""
        try:
            import google.generativeai as genai

            genai.configure(api_key=self.gemini_api_key)
            model = genai.GenerativeModel('gemini-1.5-flash')
            
            prompt = (
                "You are a fairness expert. Summarise these audit results in 3-5 "
                "concise sentences for a non-technical stakeholder. "
                "Highlight attributes that failed and the most critical metrics.\n\n"
                f"Results: {audit_dicts}"
            )
            
            response = model.generate_content(prompt)
            return response.text
        except Exception as exc:  # pragma: no cover
            logger.error("Failed to generate executive summary: %s", exc)
            return ""

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def render_html(
        self,
        audit_reports: list[Any],
        *,
        report_name: str = "audit_report",
        generate_summary: bool = False,
    ) -> Path:
        """Render the audit report to an HTML file.

        Args:
            audit_reports: List of :class:`~fairscan.audit.AuditReport` instances.
            report_name: Base filename (without extension).
            generate_summary: If ``True`` and an Anthropic key is available,
                prepend an AI-generated executive summary.

        Returns:
            Path to the written HTML file.
        """
        audit_dicts = [r.to_dict() for r in audit_reports]
        summary = (
            self._generate_executive_summary(audit_dicts) if generate_summary else ""
        )

        html_content = self._template.render(
            audit_reports=[_TemplateReport(d) for d in audit_dicts],
            executive_summary=summary,
        )
        out_path = self.output_dir / f"{report_name}.html"
        out_path.write_text(html_content, encoding="utf-8")
        logger.info("HTML report written to %s", out_path)
        return out_path

    def render_pdf(
        self,
        audit_reports: list[Any],
        *,
        report_name: str = "audit_report",
        generate_summary: bool = False,
    ) -> Path:
        """Render the audit report to a PDF file via WeasyPrint.

        Args:
            audit_reports: List of :class:`~fairscan.audit.AuditReport` instances.
            report_name: Base filename (without extension).
            generate_summary: Passed through to :meth:`render_html`.

        Returns:
            Path to the written PDF file.
        """
        try:
            from weasyprint import HTML as WeasyprintHTML
        except ImportError as exc:
            raise ImportError(
                "weasyprint is required for PDF export. "
                "Install it with: pip install weasyprint"
            ) from exc

        html_path = self.render_html(
            audit_reports, report_name=report_name, generate_summary=generate_summary
        )
        pdf_path = self.output_dir / f"{report_name}.pdf"
        WeasyprintHTML(filename=str(html_path)).write_pdf(str(pdf_path))
        logger.info("PDF report written to %s", pdf_path)
        return pdf_path


# ---------------------------------------------------------------------------
# Internal template adapter
# ---------------------------------------------------------------------------


class _TemplateReport:
    """Lightweight adapter to expose audit dict keys as attributes in Jinja2."""

    def __init__(self, data: dict) -> None:
        self.__dict__.update(data)
        self.metrics = [_TemplateMetric(m) for m in data.get("metrics", [])]


class _TemplateMetric:
    def __init__(self, data: dict) -> None:
        self.__dict__.update(data)


# re-export Union for type hints used in docstrings above
from typing import Union  # noqa: E402
