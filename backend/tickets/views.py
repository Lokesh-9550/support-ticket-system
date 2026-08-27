"""Ticket, comment, category and statistics API views."""
from django.db.models import Case, Count, IntegerField, Value, When
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .filters import LogicalOrderingFilter, TicketFilter
from .models import (
    PRIORITY_RANK,
    STATUS_RANK,
    TERMINAL_STATUSES,
    Category,
    Ticket,
)
from .serializers import (
    CategorySerializer,
    CommentSerializer,
    TicketListSerializer,
    TicketSerializer,
)
from .services import add_comment, apply_ticket_update, create_ticket

from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter


def _rank_case(mapping, field):
    """Build a Case/When that maps a text column to its integer rank."""
    return Case(
        *[When(**{field: key, "then": Value(val)}) for key, val in mapping.items()],
        default=Value(0),
        output_field=IntegerField(),
    )


class TicketViewSet(viewsets.ModelViewSet):
    """CRUD for tickets, scoped to the requester's organization.

    Customers see and manage only the tickets they created; agents and admins
    see the whole organization queue.
    """

    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, SearchFilter, LogicalOrderingFilter]
    filterset_class = TicketFilter
    search_fields = ["title", "description"]
    ordering_fields = ["created_at", "updated_at", "priority", "status"]
    ordering = ["-created_at"]

    def get_queryset(self):
        user = self.request.user
        qs = (
            Ticket.objects.filter(organization_id=user.organization_id)
            .select_related("category", "assigned_to", "created_by")
            .annotate(
                comments_count=Count("comments", distinct=True),
                priority_rank=_rank_case(PRIORITY_RANK, "priority"),
                status_rank=_rank_case(STATUS_RANK, "status"),
            )
        )
        if user.is_customer_role:
            qs = qs.filter(created_by=user)
        return qs

    def get_serializer_class(self):
        if self.action == "list":
            return TicketListSerializer
        return TicketSerializer

    def perform_create(self, serializer):
        data = dict(serializer.validated_data)
        create_ticket(
            organization=self.request.user.organization,
            created_by=self.request.user,
            title=data.get("title", ""),
            description=data.get("description", ""),
            priority=data.get("priority", Ticket.Priority.MEDIUM),
            status=data.get("status", Ticket.Status.OPEN),
            category=data.get("category"),
            assigned_to=data.get("assigned_to"),
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        # Re-fetch with annotations so the response includes comments_count etc.
        instance = self.get_queryset().order_by("-created_at").first()
        out = TicketSerializer(instance, context=self.get_serializer_context())
        return Response(out.data, status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        apply_ticket_update(
            serializer.instance, self.request.user, dict(serializer.validated_data)
        )

    @extend_schema(
        methods=["GET"], responses=CommentSerializer(many=True)
    )
    @extend_schema(methods=["POST"], request=CommentSerializer, responses=CommentSerializer)
    @action(detail=True, methods=["get", "post"])
    def comments(self, request, pk=None):
        """List or add comments on a ticket (returns a plain array on GET)."""
        ticket = self.get_object()
        if request.method == "GET":
            qs = ticket.comments.select_related("author").all()
            # Customers never see internal staff notes.
            if request.user.is_customer_role:
                qs = qs.filter(is_internal=False)
            return Response(CommentSerializer(qs, many=True).data)

        serializer = CommentSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        is_internal = bool(serializer.validated_data.get("is_internal", False))
        # Only staff can post internal notes.
        if is_internal and not request.user.is_staff_member:
            is_internal = False
        comment = add_comment(
            ticket=ticket,
            author=request.user,
            body=serializer.validated_data["body"],
            is_internal=is_internal,
        )
        return Response(
            CommentSerializer(comment).data, status=status.HTTP_201_CREATED
        )


class CategoryViewSet(viewsets.ModelViewSet):
    """Categories for the requester's organization.

    Returns a plain array (no pagination). Any authenticated user may read them
    (needed to create a ticket); only staff may create, rename or delete.
    """

    serializer_class = CategorySerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return (
            Category.objects.filter(
                organization_id=self.request.user.organization_id
            )
            .annotate(ticket_count=Count("tickets", distinct=True))
            .order_by("name")
        )

    def _require_staff(self):
        if not self.request.user.is_staff_member:
            raise PermissionDenied("Only staff can modify categories.")

    def perform_create(self, serializer):
        self._require_staff()
        serializer.save(organization=self.request.user.organization)

    def perform_update(self, serializer):
        self._require_staff()
        serializer.save()

    def perform_destroy(self, instance):
        self._require_staff()
        instance.delete()


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def stats(request):
    """Dashboard aggregates for the requester's organization.

    Customers get stats for their own tickets; staff get the whole queue.
    """
    user = request.user
    qs = Ticket.objects.filter(organization_id=user.organization_id)
    if user.is_customer_role:
        qs = qs.filter(created_by=user)

    total = qs.count()
    by_status = {key: 0 for key in STATUS_RANK}
    for row in qs.values("status").annotate(n=Count("id")):
        by_status[row["status"]] = row["n"]
    by_priority = {key: 0 for key in PRIORITY_RANK}
    for row in qs.values("priority").annotate(n=Count("id")):
        by_priority[row["priority"]] = row["n"]

    total_open = sum(
        v for k, v in by_status.items() if k not in TERMINAL_STATUSES
    )
    total_resolved = sum(
        v for k, v in by_status.items() if k in TERMINAL_STATUSES
    )
    assigned_to_me = (
        qs.filter(assigned_to=user).count() if user.is_staff_member else 0
    )

    # Average resolution time in hours, computed in Python for DB portability.
    durations = [
        (t.resolved_at - t.created_at).total_seconds()
        for t in qs.filter(resolved_at__isnull=False).only(
            "resolved_at", "created_at"
        )
        if t.resolved_at and t.created_at
    ]
    avg_resolution_hours = (
        round(sum(durations) / len(durations) / 3600.0, 1) if durations else 0
    )

    return Response(
        {
            "total": total,
            "total_open": total_open,
            "total_resolved": total_resolved,
            "assigned_to_me": assigned_to_me,
            "avg_resolution_hours": avg_resolution_hours,
            "by_status": by_status,
            "by_priority": by_priority,
        }
    )
