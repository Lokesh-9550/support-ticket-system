"""Ticket API tests: CRUD, pagination, filtering, ordering, tenant isolation,
role scoping, comments, and the resolved_at lifecycle."""
import pytest

pytestmark = pytest.mark.django_db


@pytest.fixture
def category(organization):
    from tickets.models import Category

    return Category.objects.create(organization=organization, name="Billing")


def _make_ticket(organization, created_by, **kw):
    from tickets.models import Ticket

    defaults = dict(
        title="Sample",
        description="desc",
        status=Ticket.Status.OPEN,
        priority=Ticket.Priority.MEDIUM,
    )
    defaults.update(kw)
    return Ticket.objects.create(
        organization=organization, created_by=created_by, **defaults
    )


def test_create_ticket_as_customer(auth_client, customer_user, category):
    client = auth_client(customer_user)
    resp = client.post(
        "/api/tickets/",
        {
            "title": "Help me",
            "description": "It broke",
            "priority": "HIGH",
            "category_id": category.id,
        },
        format="json",
    )
    assert resp.status_code == 201, resp.content
    body = resp.json()
    assert body["title"] == "Help me"
    assert body["category"]["id"] == category.id
    assert body["created_by"]["email"] == customer_user.email
    assert body["status"] == "OPEN"


def test_ticket_list_is_paginated(auth_client, agent_user, organization):
    for i in range(15):
        _make_ticket(organization, agent_user, title=f"T{i}")
    resp = auth_client(agent_user).get("/api/tickets/")
    assert resp.status_code == 200
    body = resp.json()
    assert body["count"] == 15
    assert len(body["results"]) == 10  # default page size


def test_customer_sees_only_own_tickets(
    auth_client, customer_user, agent_user, organization
):
    _make_ticket(organization, agent_user, title="Agent ticket")
    _make_ticket(organization, customer_user, title="Customer ticket")
    resp = auth_client(customer_user).get("/api/tickets/")
    titles = [t["title"] for t in resp.json()["results"]]
    assert titles == ["Customer ticket"]


def test_tenant_isolation(auth_client, agent_user, other_organization):
    from accounts.models import User

    outsider = User(
        email="out@globex.test", role=User.Role.AGENT, organization=other_organization
    )
    outsider.set_password("demo12345")
    outsider.save()
    _make_ticket(other_organization, outsider, title="Globex only")

    resp = auth_client(agent_user).get("/api/tickets/")
    assert resp.json()["count"] == 0


def test_filter_by_status(auth_client, agent_user, organization):
    from tickets.models import Ticket

    _make_ticket(organization, agent_user, status=Ticket.Status.OPEN)
    _make_ticket(organization, agent_user, status=Ticket.Status.CLOSED)
    resp = auth_client(agent_user).get("/api/tickets/?status=OPEN")
    assert resp.json()["count"] == 1


def test_ordering_by_priority_is_logical(auth_client, agent_user, organization):
    from tickets.models import Ticket

    _make_ticket(organization, agent_user, title="low", priority=Ticket.Priority.LOW)
    _make_ticket(organization, agent_user, title="urgent", priority=Ticket.Priority.URGENT)
    _make_ticket(organization, agent_user, title="medium", priority=Ticket.Priority.MEDIUM)
    # -priority should list URGENT first, not alphabetical.
    resp = auth_client(agent_user).get("/api/tickets/?ordering=-priority")
    titles = [t["title"] for t in resp.json()["results"]]
    assert titles[0] == "urgent"
    assert titles[-1] == "low"


def test_patch_status_sets_resolved_at(auth_client, agent_user, organization):
    ticket = _make_ticket(organization, agent_user)
    assert ticket.resolved_at is None
    resp = auth_client(agent_user).patch(
        f"/api/tickets/{ticket.id}/", {"status": "RESOLVED"}, format="json"
    )
    assert resp.status_code == 200
    assert resp.json()["resolved_at"] is not None
    ticket.refresh_from_db()
    assert ticket.resolved_at is not None


def test_reopen_clears_resolved_at(auth_client, agent_user, organization):
    from tickets.models import Ticket

    ticket = _make_ticket(organization, agent_user, status=Ticket.Status.RESOLVED)
    assert ticket.resolved_at is not None
    auth_client(agent_user).patch(
        f"/api/tickets/{ticket.id}/", {"status": "OPEN"}, format="json"
    )
    ticket.refresh_from_db()
    assert ticket.resolved_at is None


def test_assign_to_customer_is_rejected(
    auth_client, agent_user, customer_user, organization
):
    ticket = _make_ticket(organization, agent_user)
    resp = auth_client(agent_user).patch(
        f"/api/tickets/{ticket.id}/",
        {"assigned_to_id": customer_user.id},
        format="json",
    )
    # Tickets can only be assigned to staff (agents/admins).
    assert resp.status_code == 400


def test_add_and_list_comments(auth_client, agent_user, customer_user, organization):
    ticket = _make_ticket(organization, customer_user)
    staff = auth_client(agent_user)
    # Public reply + internal note.
    assert staff.post(
        f"/api/tickets/{ticket.id}/comments/",
        {"body": "Looking into it", "is_internal": False},
        format="json",
    ).status_code == 201
    staff.post(
        f"/api/tickets/{ticket.id}/comments/",
        {"body": "Internal note", "is_internal": True},
        format="json",
    )
    # Staff sees both; customer sees only the public one.
    assert len(staff.get(f"/api/tickets/{ticket.id}/comments/").json()) == 2
    cust = auth_client(customer_user)
    cust_comments = cust.get(f"/api/tickets/{ticket.id}/comments/").json()
    assert len(cust_comments) == 1
    assert cust_comments[0]["is_internal"] is False


def test_unauthenticated_access_blocked(api_client):
    assert api_client.get("/api/tickets/").status_code == 401
