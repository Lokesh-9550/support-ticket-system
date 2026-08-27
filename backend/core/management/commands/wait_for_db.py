"""
Block until the database accepts connections.

Postgres in Docker Compose may still be starting when the backend container
boots. The entrypoint runs this before migrating so the first request never
races the database.
"""
import time

from django.core.management.base import BaseCommand
from django.db import connections
from django.db.utils import OperationalError


class Command(BaseCommand):
    help = "Wait for the default database to become available."

    def add_arguments(self, parser):
        parser.add_argument("--timeout", type=int, default=60)
        parser.add_argument("--interval", type=float, default=1.0)

    def handle(self, *args, **options):
        timeout = options["timeout"]
        interval = options["interval"]
        deadline = time.time() + timeout

        self.stdout.write("Waiting for database...")
        while True:
            try:
                connections["default"].ensure_connection()
            except OperationalError:
                if time.time() >= deadline:
                    self.stderr.write(
                        self.style.ERROR(
                            f"Database not available after {timeout}s."
                        )
                    )
                    raise SystemExit(1)
                time.sleep(interval)
            else:
                self.stdout.write(self.style.SUCCESS("Database is available."))
                return
