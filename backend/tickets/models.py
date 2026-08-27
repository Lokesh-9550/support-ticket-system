"""
Ticketing domain models.

A :class:`Ticket` belongs to an organization and moves through a status
lifecycle (OPEN → IN_PROGRESS → PENDING → RESOLVED → CLOSED) at one of four
priorities. Categories group tickets within an organization. Comments form the
conversation thread and may be marked *internal* (visible to staff only).
:class:`TicketActivity` records an audit trail of notable changes.
"""
from django.conf import settings
from django.db import models
from django.utils import timezone

# Logical sort weights. Stored data uses the string values below; these maps let
# the API order by real severity/lifecycle position instead of alphabetically.
PRIORITY_RANK = {"LOW": 1, "MEDIUM": 2, "HIGH": 3, "URGENT": 4}
STATUS_RANK = {
    "OPEN": 1,
    "IN_PROGRESS": 2,
    "PENDING": 3,
    "RESOLVED": 4,
    "CLOSED": 5,
}

# Statuses that count as "closed out" — used to stamp/clear resolved_at.
TERMINAL_STATUSES = {"RESOLVED", "CLOSED"}


class Category(models.Model):
    organization = models.ForeignKey(
        "accounts.Organization",
        on_delete=models.CASCADE,
        related_name="categories",
    )
    name = models.CharField(max_length=120)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "name"],
                name="uniq_category_name_per_org",
            )
        ]

    def __str__(self):
        return self.name


class Ticket(models.Model):
    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        IN_PROGRESS = "IN_PROGRESS", "In progress"
        PENDING = "PENDING", "Pending"
        RESOLVED = "RESOLVED", "Resolved"
        CLOSED = "CLOSED", "Closed"

    class Priority(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        URGENT = "URGENT", "Urgent"

    organization = models.ForeignKey(
        "accounts.Organization",
        on_delete=models.CASCADE,
        related_name="tickets",
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN
    )
    priority = models.CharField(
        max_length=20, choices=Priority.choices, default=Priority.MEDIUM
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tickets",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="created_tickets",
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_tickets",
    )
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization", "status"]),
            models.Index(fields=["organization", "priority"]),
            models.Index(fields=["organization", "assigned_to"]),
        ]

    def __str__(self):
        return f"#{self.pk} {self.title}"

    def save(self, *args, **kwargs):
        # Keep resolved_at in sync with the lifecycle: stamp it the moment a
        # ticket enters a terminal status, clear it if the ticket is reopened.
        if self.status in TERMINAL_STATUSES:
            if self.resolved_at is None:
                self.resolved_at = timezone.now()
        else:
            self.resolved_at = None
        super().save(*args, **kwargs)

    @property
    def priority_rank(self):
        return PRIORITY_RANK.get(self.priority, 0)

    @property
    def status_rank(self):
        return STATUS_RANK.get(self.status, 0)


class Comment(models.Model):
    ticket = models.ForeignKey(
        Ticket, on_delete=models.CASCADE, related_name="comments"
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="comments",
    )
    body = models.TextField()
    # Internal notes are visible to staff (agents/admins) but hidden from the
    # customer who opened the ticket.
    is_internal = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"Comment on #{self.ticket_id} by {self.author_id}"


class TicketActivity(models.Model):
    """Audit trail entry (status changes, assignment, etc.)."""

    ticket = models.ForeignKey(
        Ticket, on_delete=models.CASCADE, related_name="activities"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="ticket_activities",
    )
    verb = models.CharField(max_length=255)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["created_at"]
        verbose_name_plural = "ticket activities"

    def __str__(self):
        return f"#{self.ticket_id}: {self.verb}"
