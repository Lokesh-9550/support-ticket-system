"""
Domain services for tickets.

Business actions (create, assign, change status, comment) live here so they can
be reused by API views and — importantly — trigger side effects like email
notifications and audit-trail entries in one place. Notifications are dispatched
through Celery so the request returns immediately.
"""
from django.utils import timezone

from .models import Comment, Ticket, TicketActivity


def _notify(task_name, *args):
    """Fire a Celery notification task, tolerating a missing broker locally.

    Under ``CELERY_TASK_ALWAYS_EAGER`` (tests) this runs inline. In normal
    operation it enqueues; if the broker is briefly unreachable we swallow the
    error so the user's action still succeeds.
    """
    try:
        from notifications import tasks

        getattr(tasks, task_name).delay(*args)
    except Exception:  # pragma: no cover - broker hiccups shouldn't 500 the API
        pass


def log_activity(ticket, actor, verb):
    TicketActivity.objects.create(ticket=ticket, actor=actor, verb=verb)


def create_ticket(*, organization, created_by, **fields):
    ticket = Ticket(organization=organization, created_by=created_by, **fields)
    ticket.save()
    log_activity(ticket, created_by, "created the ticket")
    if ticket.assigned_to_id:
        log_activity(ticket, created_by, f"assigned it to {ticket.assigned_to.full_name}")
        _notify("send_ticket_assigned_email", ticket.id)
    _notify("send_ticket_created_email", ticket.id)
    return ticket


def apply_ticket_update(ticket, actor, validated_data):
    """Apply a partial update, recording activity and firing notifications."""
    prev_status = ticket.status
    prev_assignee_id = ticket.assigned_to_id

    for field, value in validated_data.items():
        setattr(ticket, field, value)
    ticket.save()

    if "status" in validated_data and validated_data["status"] != prev_status:
        log_activity(
            ticket, actor, f"changed status from {prev_status} to {ticket.status}"
        )
        _notify("send_status_changed_email", ticket.id, prev_status, ticket.status)

    if "assigned_to" in validated_data and ticket.assigned_to_id != prev_assignee_id:
        if ticket.assigned_to_id:
            log_activity(ticket, actor, f"assigned it to {ticket.assigned_to.full_name}")
            _notify("send_ticket_assigned_email", ticket.id)
        else:
            log_activity(ticket, actor, "unassigned the ticket")

    return ticket


def add_comment(*, ticket, author, body, is_internal=False):
    comment = Comment.objects.create(
        ticket=ticket, author=author, body=body, is_internal=is_internal
    )
    # Touch the ticket so ordering by -updated_at reflects new activity.
    Ticket.objects.filter(pk=ticket.pk).update(updated_at=timezone.now())
    verb = "added an internal note" if is_internal else "commented"
    log_activity(ticket, author, verb)
    return comment
