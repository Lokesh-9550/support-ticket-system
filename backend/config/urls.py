"""
Root URL configuration.

The React SPA talks to everything under ``/api/``. nginx proxies ``/api`` to
this service in production, and Vite proxies it in development, so all routes
here live under that prefix. Every path ends in a trailing slash because the
frontend axios client always appends one.
"""
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
)

from core.views import health

urlpatterns = [
    path("admin/", admin.site.urls),
    # Health check (used by Docker Compose + the frontend's status probe).
    path("api/health/", health, name="health"),
    # OpenAPI schema + Swagger UI.
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    # Feature apps.
    path("api/auth/", include("accounts.urls")),
    path("api/", include("accounts.user_urls")),
    path("api/", include("tickets.urls")),
]
