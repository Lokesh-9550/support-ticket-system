"""
Seed a demo organization so the app is explorable the moment it boots.

Idempotent: safe to run on every container start. It creates the "Acme Inc"
tenant, three role-based logins, a handful of categories, and a realistic spread
of tickets (varied status/priority, some assigned, with comments) so the
dashboard charts and filters have something to show.

Logins (password ``demo12345`` unless DEMO_PASSWORD overrides):
    admin@acme.test     — Admin
    agent@acme.test     — Agent
    customer@acme.test  — Customer
"""
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import Organization, User
from tickets.models import Category, Comment, Ticket


class Command(BaseCommand):
    help = "Create a demo organization with users, categories and sample tickets."

    @transaction.atomic
    def handle(self, *args, **options):
        password = settings.DEMO_PASSWORD

        org, _ = Organization.objects.get_or_create(
            slug="acme", defaults={"name": "Acme Inc"}
        )

        def make_user(email, first, last, role):
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "first_name": first,
                    "last_name": last,
                    "role": role,
                    "organization": org,
                    "is_staff": role == User.Role.ADMIN,
                },
            )
            if created:
                user.set_password(password)
                user.save()
            return user

        admin = make_user("admin@acme.test", "Ada", "Admin", User.Role.ADMIN)
        agent = make_user("agent@acme.test", "Gary", "Agent", User.Role.AGENT)
        agent2 = make_user("agent2@acme.test", "Nina", "Nguyen", User.Role.AGENT)
        customer = make_user(
            "customer@acme.test", "Cara", "Customer", User.Role.CUSTOMER
        )
        customer2 = make_user(
            "customer2@acme.test", "Sam", "Rivera", User.Role.CUSTOMER
        )

        category_names = [
            "Billing",
            "Technical",
            "Account",
            "Feature Request",
            "Bug Report",
        ]
        categories = {}
        for name in category_names:
            cat, _ = Category.objects.get_or_create(organization=org, name=name)
            categories[name] = cat

        # Only seed sample tickets once (keyed on the org having none yet).
        if Ticket.objects.filter(organization=org).exists():
            self.stdout.write(
                self.style.SUCCESS("Demo data already present; skipping tickets.")
            )
            return

        now = timezone.now()
        sample = [
            {
                "title": "Cannot log in after password reset",
                "description": "I reset my password but the new one is rejected on login.",
                "status": Ticket.Status.OPEN,
                "priority": Ticket.Priority.HIGH,
                "category": "Account",
                "created_by": customer,
                "assigned_to": agent,
                "age_hours": 3,
            },
            {
                "title": "Invoice shows incorrect tax amount",
                "description": "March invoice applied 18% instead of 8% tax.",
                "status": Ticket.Status.IN_PROGRESS,
                "priority": Ticket.Priority.MEDIUM,
                "category": "Billing",
                "created_by": customer,
                "assigned_to": agent,
                "age_hours": 27,
            },
            {
                "title": "Dashboard charts fail to load on Safari",
                "description": "Charts render on Chrome but stay blank on Safari 17.",
                "status": Ticket.Status.OPEN,
                "priority": Ticket.Priority.URGENT,
                "category": "Bug Report",
                "created_by": customer2,
                "assigned_to": agent2,
                "age_hours": 50,
            },
            {
                "title": "Add CSV export for ticket list",
                "description": "It would help to export the filtered ticket list to CSV.",
                "status": Ticket.Status.PENDING,
                "priority": Ticket.Priority.LOW,
                "category": "Feature Request",
                "created_by": customer2,
                "assigned_to": None,
                "age_hours": 96,
            },
            {
                "title": "API returns 500 on bulk update",
                "description": "PATCHing more than 50 tickets at once returns a server error.",
                "status": Ticket.Status.RESOLVED,
                "priority": Ticket.Priority.HIGH,
                "category": "Technical",
                "created_by": customer,
                "assigned_to": agent,
                "age_hours": 120,
            },
            {
                "title": "Request refund for duplicate charge",
                "description": "I was charged twice for the annual plan on the 2nd.",
                "status": Ticket.Status.CLOSED,
                "priority": Ticket.Priority.MEDIUM,
                "category": "Billing",
                "created_by": customer2,
                "assigned_to": agent2,
                "age_hours": 200,
            },
            {
                "title": "Two-factor authentication setup fails",
                "description": "QR code never appears when enabling 2FA.",
                "status": Ticket.Status.OPEN,
                "priority": Ticket.Priority.MEDIUM,
                "category": "Account",
                "created_by": customer,
                "assigned_to": None,
                "age_hours": 8,
            },
            {
                "title": "Feature: dark mode for the portal",
                "description": "Please add a dark theme for late-night support work.",
                "status": Ticket.Status.IN_PROGRESS,
                "priority": Ticket.Priority.LOW,
                "category": "Feature Request",
                "created_by": customer2,
                "assigned_to": agent,
                "age_hours": 60,
            },
        ]

        created_tickets = []
        for data in sample:
            created_at = now - timedelta(hours=data["age_hours"])
            ticket = Ticket(
                organization=org,
                title=data["title"],
                description=data["description"],
                status=data["status"],
                priority=data["priority"],
                category=categories[data["category"]],
                created_by=data["created_by"],
                assigned_to=data["assigned_to"],
            )
            # Bypass save()'s auto-stamping so seeded created_at sticks, then
            # normalize resolved_at for terminal statuses.
            ticket.save()
            Ticket.objects.filter(pk=ticket.pk).update(created_at=created_at)
            created_tickets.append(ticket)

        # A few comments to populate ticket threads and comment counts.
        Comment.objects.create(
            ticket=created_tickets[0],
            author=agent,
            body="Thanks for reporting — can you confirm which browser you used?",
            is_internal=False,
        )
        Comment.objects.create(
            ticket=created_tickets[0],
            author=admin,
            body="Looks like a cache issue on our end. Investigating.",
            is_internal=True,
        )
        Comment.objects.create(
            ticket=created_tickets[1],
            author=agent,
            body="Confirmed the tax rule misfire. Fix scheduled for this week.",
            is_internal=False,
        )
        Comment.objects.create(
            ticket=created_tickets[4],
            author=agent,
            body="Deployed a fix and verified bulk update works up to 500 rows.",
            is_internal=False,
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded '{org.name}' with {len(created_tickets)} tickets, "
                f"{len(categories)} categories and 5 users."
            )
        )
