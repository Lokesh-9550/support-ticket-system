"""
Celery tasks for ticket notifications and background automation.

Email is sent through Django's mail backend — Mailhog in Docker Compose (so you
can watch messages at http://localhost:8025 without a real SMTP account), and an
in-memory backend under tests. Tasks are defensive: a missing ticket or a mail
error must never crash the worker.

The two periodic jobs (registered in ``config/celery.py``) are:

* :func:`escalate_stale_tickets` — bumps still-open tickets past the SLA window
  to URGENT and notifies the assignee/admins.
* :func:`daily_digest` — emails each organization's admins a queue summary.
"""
import logging
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

logger = logging.getLogger(__name__)


def _send(subject, message, recipients):
    recipients = [r for r in recipients if r]
    if not recipients:
        return 0
    try:
        return send_mail(
            subject,
            message,
            settings.DEFAULT_FROM_EMAIL,
            recipients,
            fail_silently=True,
        )
    except Exception:  # pragma: no cover - never let mail crash a task
        logger.exception("Failed sending notification email")
        return 0


@shared_task
def send_ticket_created_email(ticket_id):
    from tickets.models import Ticket

    ticket = Ticket.objects.filter(pk=ticket_id).select_related(
        "created_by", "organization"
    ).first()
    if not ticket:
        return "ticket-missing"
    subject = f"[Helpdesk] New ticket #{ticket.id}: {ticket.title}"
    body = (
        f"A new {ticket.priority} priority ticket was opened by "
        f"{ticket.created_by.full_name}.\n\n{ticket.description}"
    )
    # Notify org admins.
    from accounts.models import User

    admins = User.objects.filter(
        organization_id=ticket.organization_id, role=User.Role.ADMIN
    ).values_list("email", flat=True)
    _send(subject, body, list(admins))
    return "sent"


@shared_task
def send_ticket_assigned_email(ticket_id):
    from tickets.models import Ticket

    ticket = Ticket.objects.filter(pk=ticket_id).select_related(
        "assigned_to"
    ).first()
    if not ticket or not ticket.assigned_to:
        return "no-assignee"
    subject = f"[Helpdesk] Ticket #{ticket.id} assigned to you"
    body = (
        f"You have been assigned ticket #{ticket.id}: {ticket.title}\n"
        f"Priority: {ticket.priority} | Status: {ticket.status}"
    )
    _send(subject, body, [ticket.assigned_to.email])
    return "sent"


@shared_task
def send_status_changed_email(ticket_id, old_status, new_status):
    from tickets.models import Ticket

    ticket = Ticket.objects.filter(pk=ticket_id).select_related(
        "created_by", "assigned_to"
    ).first()
    if not ticket:
        return "ticket-missing"
    subject = f"[Helpdesk] Ticket #{ticket.id} is now {new_status}"
    body = (
        f"Ticket #{ticket.id}: {ticket.title}\n"
        f"Status changed from {old_status} to {new_status}."
    )
    recipients = [ticket.created_by.email]
    if ticket.assigned_to:
        recipients.append(ticket.assigned_to.email)
    _send(subject, body, recipients)
    return "sent"


@shared_task
def escalate_stale_tickets():
    """Escalate OPEN tickets older than the SLA window to URGENT priority."""
    from tickets.models import Ticket
    from tickets.services import log_activity

    cutoff = timezone.now() - timedelta(
        hours=settings.SLA_ESCALATION_HOURS
    )
    stale = Ticket.objects.filter(
        status=Ticket.Status.OPEN, created_at__lt=cutoff
    ).exclude(priority=Ticket.Priority.URGENT)

    escalated = 0
    for ticket in stale.select_related("assigned_to"):
        ticket.priority = Ticket.Priority.URGENT
        ticket.save(update_fields=["priority", "updated_at"])
        log_activity(ticket, None, "auto-escalated to URGENT (SLA breach)")
        if ticket.assigned_to:
            _send(
                f"[Helpdesk] Ticket #{ticket.id} escalated to URGENT",
                f"Ticket #{ticket.id} has breached the "
                f"{settings.SLA_ESCALATION_HOURS}h SLA and is now URGENT.",
                [ticket.assigned_to.email],
            )
        escalated += 1
    return f"escalated={escalated}"


@shared_task
def daily_digest():
    """Email each organization's admins a summary of the open queue."""
    from accounts.models import Organization, User
    from tickets.models import Ticket

    sent = 0
    for org in Organization.objects.all():
        open_count = Ticket.objects.filter(
            organization=org,
            status__in=[
                Ticket.Status.OPEN,
                Ticket.Status.IN_PROGRESS,
                Ticket.Status.PENDING,
            ],
        ).count()
        admins = list(
            User.objects.filter(
                organization=org, role=User.Role.ADMIN
            ).values_list("email", flat=True)
        )
        if admins:
            _send(
                f"[Helpdesk] Daily digest for {org.name}",
                f"You currently have {open_count} open ticket(s) in the queue.",
                admins,
            )
            sent += 1
    return f"digests={sent}"
