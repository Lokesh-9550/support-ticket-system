"""
Celery application for the Helpdesk backend.

The broker and result backend are configured from Django settings using the
``CELERY_`` namespace. Periodic jobs (beat) drive the background ticket
automation described in the README: escalating stale tickets and a daily digest.
"""
import os

from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("helpdesk")

# Pull any setting prefixed with CELERY_ from Django settings.
app.config_from_object("django.conf:settings", namespace="CELERY")

# Discover tasks.py modules across installed apps.
app.autodiscover_tasks()

# --- Periodic background jobs (Celery beat) --------------------------------
app.conf.beat_schedule = {
    # Flag tickets that have sat OPEN past the SLA window every 15 minutes.
    "escalate-stale-tickets": {
        "task": "notifications.tasks.escalate_stale_tickets",
        "schedule": 15 * 60.0,
    },
    # Send a per-organization summary once a day.
    "daily-digest": {
        "task": "notifications.tasks.daily_digest",
        "schedule": crontab(hour=8, minute=0),
    },
}


@app.task(bind=True)
def debug_task(self):  # pragma: no cover - handy for local sanity checks
    print(f"Request: {self.request!r}")
