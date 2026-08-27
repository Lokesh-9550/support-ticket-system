"""
Expose the Celery app when Django starts so shared_task picks up the broker.
"""
from .celery import app as celery_app

__all__ = ("celery_app",)
