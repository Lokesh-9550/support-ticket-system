"""
Accounts domain models.

Two ideas drive the design:

* **Multi-tenancy** — every user belongs to an :class:`Organization`. Tickets,
  categories and other users are always scoped to the requester's organization,
  so two companies can share one deployment without ever seeing each other's
  data. Scoping is enforced in the viewset querysets.

* **Email-first identity with roles** — there is no separate username. Users log
  in with their email, and a ``role`` field (ADMIN / AGENT / CUSTOMER) drives
  permissions across the API.
"""
from django.contrib.auth.models import (
    AbstractBaseUser,
    BaseUserManager,
    PermissionsMixin,
)
from django.db import models
from django.utils import timezone


class Organization(models.Model):
    """A tenant. Groups users, tickets and categories."""

    name = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class UserManager(BaseUserManager):
    """Manager for the email-as-username custom user."""

    use_in_migrations = True

    def _create_user(self, email, password, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.setdefault("role", User.Role.CUSTOMER)
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("role", User.Role.ADMIN)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        return self._create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Custom user keyed by email and carrying an application role."""

    class Role(models.TextChoices):
        ADMIN = "ADMIN", "Admin"
        AGENT = "AGENT", "Agent"
        CUSTOMER = "CUSTOMER", "Customer"

    email = models.EmailField(unique=True)
    first_name = models.CharField(max_length=150, blank=True)
    last_name = models.CharField(max_length=150, blank=True)
    role = models.CharField(
        max_length=20, choices=Role.choices, default=Role.CUSTOMER
    )
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="users",
        null=True,
        blank=True,
    )

    # ``is_staff`` here is Django's admin-site flag. Application "staff"
    # (agents/admins) is derived from ``role`` via ``is_staff_member`` so the
    # two concepts never get confused.
    is_staff = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    class Meta:
        ordering = ["first_name", "last_name", "email"]

    def __str__(self):
        return self.email

    @property
    def full_name(self):
        name = f"{self.first_name} {self.last_name}".strip()
        return name or self.email

    # --- Application role helpers -----------------------------------------
    @property
    def is_admin_role(self):
        return self.role == self.Role.ADMIN

    @property
    def is_agent_role(self):
        return self.role == self.Role.AGENT

    @property
    def is_customer_role(self):
        return self.role == self.Role.CUSTOMER

    @property
    def is_staff_member(self):
        """True for the people who work the queue (admins and agents)."""
        return self.role in {self.Role.ADMIN, self.Role.AGENT}
