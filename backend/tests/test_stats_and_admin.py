"""Tests for stats, categories, and user management endpoints."""
import pytest

pytestmark = pytest.mark.django_db


def _make_ticket(organization, created_by, **kw):
    from tickets.models import Ticket

    defaults = dict(title="t", description="d", priority=Ticket.Priority.MEDIUM)
    defaults.update(kw)
    return Ticket.objects.create(
        organization=organization, created_by=created_by, **defaults
    )


def test_stats_shape_and_counts(auth_client, agent_user, organization):
    from tickets.models import Ticket

    _make_ticket(organization, agent_user, status=Ticket.Status.OPEN)
    _make_ticket(organization, agent_user, status=Ticket.Status.OPEN,
                 assigned_to=agent_user)
    _make_ticket(organization, agent_user, status=Ticket.Status.RESOLVED)

    resp = auth_client(agent_user).get("/api/stats/")
    assert resp.status_code == 200
    body = resp.json()
    for key in (
        "total",
        "total_open",
        "total_resolved",
        "assigned_to_me",
        "avg_resolution_hours",
        "by_status",
        "by_priority",
    ):
        assert key in body
    assert body["total"] == 3
    assert body["total_open"] == 2
    assert body["total_resolved"] == 1
    assert body["assigned_to_me"] == 1
    assert body["by_status"]["OPEN"] == 2


def test_categories_returns_plain_array_with_counts(
    auth_client, agent_user, organization
):
    from tickets.models import Category

    cat = Category.objects.create(organization=organization, name="Billing")
    _make_ticket(organization, agent_user, category=cat)

    resp = auth_client(agent_user).get("/api/categories/")
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)  # not paginated
    assert data[0]["name"] == "Billing"
    assert data[0]["ticket_count"] == 1


def test_staff_can_create_category_customer_cannot(
    auth_client, agent_user, customer_user
):
    assert auth_client(agent_user).post(
        "/api/categories/", {"name": "Technical"}, format="json"
    ).status_code == 201
    assert auth_client(customer_user).post(
        "/api/categories/", {"name": "Sneaky"}, format="json"
    ).status_code == 403


def test_users_endpoint_is_staff_only_array(
    auth_client, agent_user, customer_user
):
    # Customer is forbidden.
    assert auth_client(customer_user).get("/api/users/").status_code == 403
    # Staff gets a plain array scoped to the org.
    resp = auth_client(agent_user).get("/api/users/")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


def test_staff_can_create_user(auth_client, admin_user):
    resp = auth_client(admin_user).post(
        "/api/users/",
        {
            "first_name": "New",
            "last_name": "Agent",
            "email": "newagent@acme.test",
            "password": "supersecret1",
            "role": "AGENT",
        },
        format="json",
    )
    assert resp.status_code == 201, resp.content
    assert resp.json()["email"] == "newagent@acme.test"


def test_health_endpoint_is_public(api_client):
    resp = api_client.get("/api/health/")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
