"""Serializers for categories, tickets and comments."""
from rest_framework import serializers

from accounts.models import User
from accounts.serializers import UserMiniSerializer

from .models import Category, Comment, Ticket


class CategoryMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name"]


class CategorySerializer(serializers.ModelSerializer):
    # Annotated in the viewset queryset; harmless default for plain creates.
    ticket_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ["id", "name", "ticket_count", "created_at"]
        read_only_fields = ["id", "ticket_count", "created_at"]

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Name cannot be blank.")
        request = self.context["request"]
        qs = Category.objects.filter(
            organization=request.user.organization, name__iexact=value
        )
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A category with this name already exists.")
        return value


class CommentSerializer(serializers.ModelSerializer):
    author = UserMiniSerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ["id", "body", "is_internal", "author", "created_at"]
        read_only_fields = ["id", "author", "created_at"]

    def validate_body(self, value):
        if not value.strip():
            raise serializers.ValidationError("Comment body cannot be empty.")
        return value


class TicketListSerializer(serializers.ModelSerializer):
    """Compact row for the paginated tickets table."""

    category = CategoryMiniSerializer(read_only=True)
    assigned_to = UserMiniSerializer(read_only=True)
    created_by = UserMiniSerializer(read_only=True)
    comments_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Ticket
        fields = [
            "id",
            "title",
            "status",
            "priority",
            "category",
            "assigned_to",
            "created_by",
            "comments_count",
            "created_at",
            "updated_at",
        ]


class TicketSerializer(serializers.ModelSerializer):
    """Full ticket used for retrieve/create/update.

    Reads expose nested ``category`` / ``assigned_to`` / ``created_by`` objects;
    writes accept ``category_id`` and ``assigned_to_id`` (both nullable), which
    the frontend sends as numbers.
    """

    category = CategoryMiniSerializer(read_only=True)
    assigned_to = UserMiniSerializer(read_only=True)
    created_by = UserMiniSerializer(read_only=True)
    comments_count = serializers.IntegerField(read_only=True, default=0)

    category_id = serializers.PrimaryKeyRelatedField(
        source="category",
        queryset=Category.objects.all(),
        required=False,
        allow_null=True,
        write_only=True,
    )
    assigned_to_id = serializers.PrimaryKeyRelatedField(
        source="assigned_to",
        queryset=User.objects.all(),
        required=False,
        allow_null=True,
        write_only=True,
    )

    class Meta:
        model = Ticket
        fields = [
            "id",
            "title",
            "description",
            "status",
            "priority",
            "category",
            "category_id",
            "assigned_to",
            "assigned_to_id",
            "created_by",
            "comments_count",
            "created_at",
            "updated_at",
            "resolved_at",
        ]
        read_only_fields = [
            "id",
            "created_by",
            "comments_count",
            "created_at",
            "updated_at",
            "resolved_at",
        ]

    # --- Cross-tenant safety checks ---------------------------------------
    # NOTE: DRF looks up field-level validators by the *serializer field name*,
    # so these must be named after ``category_id`` / ``assigned_to_id`` even
    # though the fields map (via ``source``) onto ``category`` / ``assigned_to``.
    # The value passed in is the resolved model instance (or None).
    def _org_id(self):
        return self.context["request"].user.organization_id

    def validate_category_id(self, category):
        if category is not None and category.organization_id != self._org_id():
            raise serializers.ValidationError("Invalid category for this organization.")
        return category

    def validate_assigned_to_id(self, assignee):
        if assignee is None:
            return assignee
        if assignee.organization_id != self._org_id():
            raise serializers.ValidationError("Cannot assign to a user outside your organization.")
        if not assignee.is_staff_member:
            raise serializers.ValidationError("Tickets can only be assigned to agents or admins.")
        return assignee
