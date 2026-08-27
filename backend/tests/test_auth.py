"""Authentication flow tests: register, login, me, token refresh."""
import pytest

pytestmark = pytest.mark.django_db


def test_register_creates_user_and_returns_tokens(api_client):
    resp = api_client.post(
        "/api/auth/register/",
        {
            "email": "new@user.test",
            "password": "supersecret1",
            "first_name": "New",
            "last_name": "User",
        },
        format="json",
    )
    assert resp.status_code == 201
    body = resp.json()
    assert "access" in body and "refresh" in body
    assert body["user"]["email"] == "new@user.test"
    # A fresh registrant gets their own organization (tenant isolation).
    assert body["user"]["organization"] is not None
    assert body["user"]["role"] == "CUSTOMER"


def test_register_rejects_duplicate_email(api_client, customer_user):
    resp = api_client.post(
        "/api/auth/register/",
        {"email": customer_user.email, "password": "supersecret1"},
        format="json",
    )
    assert resp.status_code == 400


def test_login_returns_tokens_and_user(api_client, customer_user, password):
    resp = api_client.post(
        "/api/auth/login/",
        {"email": customer_user.email, "password": password},
        format="json",
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["access"]
    assert body["user"]["role"] == "CUSTOMER"


def test_login_rejects_bad_password(api_client, customer_user):
    resp = api_client.post(
        "/api/auth/login/",
        {"email": customer_user.email, "password": "wrong"},
        format="json",
    )
    assert resp.status_code == 400


def test_me_requires_auth(api_client):
    assert api_client.get("/api/auth/me/").status_code == 401


def test_me_returns_current_user(auth_client, agent_user):
    resp = auth_client(agent_user).get("/api/auth/me/")
    assert resp.status_code == 200
    assert resp.json()["email"] == agent_user.email
    assert resp.json()["is_staff_member"] is True


def test_token_refresh(api_client, customer_user, password):
    login = api_client.post(
        "/api/auth/login/",
        {"email": customer_user.email, "password": password},
        format="json",
    ).json()
    resp = api_client.post(
        "/api/auth/refresh/", {"refresh": login["refresh"]}, format="json"
    )
    assert resp.status_code == 200
    assert resp.json()["access"]
