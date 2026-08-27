"""Serializers for authentication and user management."""
from django.contrib.auth import authenticate
from django.utils.text import slugify
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Organization, User


def tokens_for_user(user):
    """Return a fresh access/refresh pair for ``user``."""
    refresh = RefreshToken.for_user(user)
    return {"refresh": str(refresh), "access": str(refresh.access_token)}


class UserMiniSerializer(serializers.ModelSerializer):
    """Compact user representation embedded in tickets and comments."""

    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "role"]


class UserSerializer(serializers.ModelSerializer):
    """Full user representation used by ``/auth/me/`` and the users list."""

    full_name = serializers.CharField(read_only=True)
    organization_name = serializers.CharField(
        source="organization.name", read_only=True, default=None
    )
    is_staff_member = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "organization",
            "organization_name",
            "is_staff_member",
            "date_joined",
        ]
        read_only_fields = fields


class UserCreateSerializer(serializers.ModelSerializer):
    """Create a teammate from the Workspace screen (staff only).

    The organization is taken from the requesting user, never from the client,
    so a staff member can only ever add users to their own tenant.
    """

    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(
        choices=[User.Role.AGENT, User.Role.CUSTOMER, User.Role.ADMIN]
    )

    class Meta:
        model = User
        fields = ["id", "first_name", "last_name", "email", "password", "role"]

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def create(self, validated_data):
        request = self.context["request"]
        password = validated_data.pop("password")
        user = User(organization=request.user.organization, **validated_data)
        user.set_password(password)
        user.save()
        return user


class RegisterSerializer(serializers.Serializer):
    """Public self-service signup.

    A brand-new registrant gets their own organization (tenant), so they never
    see anyone else's tickets. Self-registration cannot mint an admin of an
    existing tenant — the role is limited to agent/customer and applies only to
    the freshly created organization.
    """

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(required=False, allow_blank=True, default="")
    last_name = serializers.CharField(required=False, allow_blank=True, default="")
    organization_name = serializers.CharField(required=False, allow_blank=True)
    role = serializers.ChoiceField(
        choices=[User.Role.AGENT, User.Role.CUSTOMER],
        required=False,
        default=User.Role.CUSTOMER,
    )

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def _unique_slug(self, base):
        base = slugify(base) or "org"
        slug = base
        i = 2
        while Organization.objects.filter(slug=slug).exists():
            slug = f"{base}-{i}"
            i += 1
        return slug

    def create(self, validated_data):
        org_name = validated_data.get("organization_name") or (
            f"{validated_data['email'].split('@')[0]}'s workspace"
        )
        organization = Organization.objects.create(
            name=org_name, slug=self._unique_slug(org_name)
        )
        user = User(
            email=validated_data["email"],
            first_name=validated_data.get("first_name", ""),
            last_name=validated_data.get("last_name", ""),
            role=validated_data.get("role", User.Role.CUSTOMER),
            organization=organization,
        )
        user.set_password(validated_data["password"])
        user.save()
        return user


class LoginSerializer(serializers.Serializer):
    """Validate email + password and hand back the authenticated user."""

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        request = self.context.get("request")
        user = authenticate(
            request,
            username=attrs["email"].lower().strip(),
            password=attrs["password"],
        )
        if not user:
            raise serializers.ValidationError(
                {"detail": "Invalid email or password."}
            )
        if not user.is_active:
            raise serializers.ValidationError(
                {"detail": "This account is disabled."}
            )
        attrs["user"] = user
        return attrs
