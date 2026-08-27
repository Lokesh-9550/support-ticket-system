"""Custom DRF exception handler.

Keeps error payloads consistent so the frontend's ``extractError`` helper can
surface a useful message. DRF's default already returns ``{"detail": ...}`` for
most cases; we make sure unexpected errors don't leak stack traces while still
being distinguishable.
"""
import logging

from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        return response

    # Anything not handled by DRF (an unexpected server error). Log it and
    # return a clean 500 rather than an HTML debug page.
    logger.exception("Unhandled API exception", exc_info=exc)
    from rest_framework.response import Response

    return Response(
        {"detail": "An unexpected server error occurred."},
        status=500,
    )
