"""Lightweight, unauthenticated health endpoint."""
from django.db import connection
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    permission_classes,
)
from rest_framework.response import Response


@api_view(["GET"])
@authentication_classes([])
@permission_classes([])
def health(request):
    """Report service + database status.

    Used by Docker Compose healthchecks and the frontend to confirm the API is
    reachable before showing the login screen.
    """
    db_ok = True
    try:
        connection.ensure_connection()
    except Exception:  # pragma: no cover - only hit when DB is down
        db_ok = False

    return Response(
        {
            "status": "ok" if db_ok else "degraded",
            "service": "helpdesk-api",
            "database": "ok" if db_ok else "unavailable",
        },
        status=200 if db_ok else 503,
    )
