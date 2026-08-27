#!/usr/bin/env bash
#
# Web-service entrypoint. Waits for Postgres, applies the schema, seeds demo
# data (idempotent), collects static files, then launches gunicorn.
#
# The Celery worker and beat services override `command` in docker-compose and
# therefore skip the migrate/seed steps below.
#
set -euo pipefail

echo "==> Waiting for the database..."
python manage.py wait_for_db

# Migrations are generated at container start so the repo stays migration-free
# and always in sync with the models (fine for a demo/portfolio project).
echo "==> Building schema..."
python manage.py makemigrations accounts tickets notifications --noinput
python manage.py migrate --noinput

echo "==> Seeding demo data (idempotent)..."
python manage.py seed_demo

echo "==> Collecting static files..."
python manage.py collectstatic --noinput

echo "==> Starting gunicorn on :8000"
exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers "${GUNICORN_WORKERS:-3}" --timeout 60
