# syntax=docker/dockerfile:1
FROM python:3.12-slim

# Keep Python lean and predictable inside the container.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Install dependencies first for better layer caching.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the application source.
COPY . .

# entrypoint.sh runs migrations + seed + collectstatic before launching gunicorn
# (used by the web service; worker/beat override the command).
RUN chmod +x entrypoint.sh

EXPOSE 8000

# Default command; docker-compose overrides this for the web/worker/beat roles.
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3"]
