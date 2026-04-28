"""
monitor.py — Continuous fairness monitoring with Celery + Redis.

Responsibilities:
  - Define Celery tasks that re-run the full audit pipeline on a schedule.
  - Persist metric snapshots to Redis for dashboard consumption via the
    FastAPI service layer.
  - Emit alerts when a metric breaches its threshold.
"""

from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timezone
from typing import Any, Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Celery application
# ---------------------------------------------------------------------------

REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

try:
    from celery import Celery

    celery_app = Celery("fairscan", broker=REDIS_URL, backend=REDIS_URL)
    celery_app.conf.update(
        task_serializer="json",
        result_serializer="json",
        accept_content=["json"],
        timezone="UTC",
        enable_utc=True,
        task_track_started=True,
    )
except ImportError:  # pragma: no cover
    celery_app = None  # type: ignore[assignment]
    logger.warning("Celery not installed; monitoring tasks will be unavailable.")


# ---------------------------------------------------------------------------
# Redis metric store
# ---------------------------------------------------------------------------


class MetricStore:
    """Thin wrapper around Redis for storing metric snapshots.

    Each snapshot is stored as a JSON string in a Redis list keyed by:
    ``fairscan:metrics:<attribute>:<metric_name>``

    Args:
        redis_url: Redis connection URL.
        max_snapshots: Maximum number of snapshots retained per metric key.
    """

    def __init__(
        self,
        redis_url: str = REDIS_URL,
        *,
        max_snapshots: int = 1000,
    ) -> None:
        try:
            import redis

            self._client = redis.Redis.from_url(redis_url, decode_responses=True)
        except ImportError as exc:  # pragma: no cover
            raise ImportError(
                "redis package is required. Install with: pip install redis"
            ) from exc
        self.max_snapshots = max_snapshots

    def push(
        self,
        attribute: str,
        metric_name: str,
        value: float,
        *,
        extra: Optional[dict] = None,
    ) -> None:
        """Push a metric snapshot to Redis.

        Args:
            attribute: Protected attribute name.
            metric_name: Fairness metric name.
            value: Computed metric value.
            extra: Optional extra fields to store alongside the value.
        """
        key = f"fairscan:metrics:{attribute}:{metric_name}"
        payload = json.dumps(
            {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "value": value,
                **(extra or {}),
            }
        )
        pipeline = self._client.pipeline()
        pipeline.lpush(key, payload)
        pipeline.ltrim(key, 0, self.max_snapshots - 1)
        pipeline.execute()
        logger.debug("Pushed metric snapshot to key %r", key)

    def get_history(
        self,
        attribute: str,
        metric_name: str,
        *,
        limit: int = 100,
    ) -> list[dict]:
        """Retrieve recent metric snapshots (newest first).

        Args:
            attribute: Protected attribute name.
            metric_name: Fairness metric name.
            limit: Maximum number of records to return.

        Returns:
            List of snapshot dicts.
        """
        key = f"fairscan:metrics:{attribute}:{metric_name}"
        raw = self._client.lrange(key, 0, limit - 1)
        return [json.loads(r) for r in raw]

    def get_latest(self, attribute: str, metric_name: str) -> Optional[dict]:
        """Retrieve the most recent snapshot for a metric.

        Returns ``None`` if no data is stored yet.
        """
        history = self.get_history(attribute, metric_name, limit=1)
        return history[0] if history else None


# ---------------------------------------------------------------------------
# Celery tasks
# ---------------------------------------------------------------------------


def _make_task(app: Any):  # noqa: ANN001
    """Register monitoring tasks on the Celery app (lazy to avoid import-time errors)."""

    @app.task(name="fairscan.monitor.run_audit_snapshot", bind=True, max_retries=3)
    def run_audit_snapshot(
        self,  # noqa: ANN001
        *,
        dataset_path: str,
        label_col: str,
        prediction_col: str,
        protected_attributes: list[str],
        group_map: dict[str, list],
        thresholds: Optional[dict[str, float]] = None,
    ) -> dict:
        """Celery task: run a full audit snapshot and persist results.

        Args:
            dataset_path: Path to the CSV / Parquet dataset.
            label_col: Ground-truth label column.
            prediction_col: Model prediction column.
            protected_attributes: Columns to audit.
            group_map: ``{attr: [privileged_value, unprivileged_value]}``.
            thresholds: Optional metric thresholds.

        Returns:
            Summary dict with pass/fail status per attribute.
        """
        try:
            import pandas as pd
            from fairscan.scan import load_dataset
            from fairscan.audit import FairnessAuditor

            df = load_dataset(dataset_path)
            auditor = FairnessAuditor(
                df,
                label_col=label_col,
                prediction_col=prediction_col,
                protected_attributes=protected_attributes,
                thresholds=thresholds,
            )
            reports = auditor.run(
                {attr: tuple(vals) for attr, vals in group_map.items()}
            )

            store = MetricStore()
            summary: dict[str, Any] = {}
            for report in reports:
                for metric in report.metrics:
                    store.push(
                        report.attribute,
                        metric.metric_name,
                        metric.value,
                        extra={"passed": metric.passed},
                    )
                summary[report.attribute] = {
                    "passed": report.passed,
                    "metrics": {m.metric_name: m.value for m in report.metrics},
                }

            logger.info("Audit snapshot complete: %s", summary)
            return summary

        except Exception as exc:
            logger.error("Audit snapshot failed: %s", exc)
            raise self.retry(exc=exc, countdown=60)

    return run_audit_snapshot


if celery_app is not None:
    run_audit_snapshot = _make_task(celery_app)


# ---------------------------------------------------------------------------
# Alert helpers
# ---------------------------------------------------------------------------


def check_alerts(
    attribute: str,
    metric_name: str,
    threshold: float,
    *,
    store: Optional[MetricStore] = None,
) -> Optional[dict]:
    """Check if the latest metric snapshot breaches a threshold.

    Args:
        attribute: Protected attribute name.
        metric_name: Fairness metric name.
        threshold: Acceptable absolute value.
        store: Optional :class:`MetricStore` instance (created lazily if ``None``).

    Returns:
        The snapshot dict if an alert is triggered, otherwise ``None``.
    """
    _store = store or MetricStore()
    latest = _store.get_latest(attribute, metric_name)
    if latest is None:
        return None
    if abs(latest["value"]) > threshold:
        logger.warning(
            "ALERT: %s/%s = %.4f exceeds threshold %.4f",
            attribute,
            metric_name,
            latest["value"],
            threshold,
        )
        return latest
    return None
