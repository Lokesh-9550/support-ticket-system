"""
Pytest fixtures and test-mode wiring.

Setting ``DJANGO_TESTING`` before Django reads its settings flips the project
into its offline test profile: in-memory SQLite, no migrations (schema built
straight from the models), eager Celery, and the locmem email backend. That
means the whole suite runs with ``pytest`` and no Postgres, Redis or network.
"""
import os

os.environ.setdefault("DJANGO_TESTING", "1")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken


@pytest.fixture
def password():
    return "demo12345"


@pytest.fixture
def organization(db):
    from accounts.models import Organization

    return Organization.objects.create(name="Acme Inc", slug="acme")


@pytest.fixture
def other_organization(db):
    from accounts.models import Organization

    return Organization.objects.create(name="Globex", slug="globex")


@pytest.fixture
def make_user(db, password):
    from accounts.models import User

    def _make(email, role, organization, **extra):
        user = User(email=email, role=role, organization=organization, **extra)
        user.set_password(password)
        user.save()
        return user

    return _make


@pytest.fixture
def admin_user(make_user, organization):
    from accounts.models import User

    return make_user("admin@acme.test", User.Role.ADMIN, organization, is_staff=True)


@pytest.fixture
def agent_user(make_user, organization):
    from accounts.models import User

    return make_user("agent@acme.test", User.Role.AGENT, organization)


@pytest.fixture
def customer_user(make_user, organization):
    from accounts.models import User

    return make_user("customer@acme.test", User.Role.CUSTOMER, organization)


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def auth_client():
    """Return a factory that yields an APIClient authenticated as ``user``."""

    def _auth(user):
        client = APIClient()
        token = RefreshToken.for_user(user).access_token
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return client

    return _auth
