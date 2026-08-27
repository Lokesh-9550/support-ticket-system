"""Filtering and ordering for the tickets list.

The frontend sends ``ordering=priority`` / ``-priority`` / ``status`` / etc. To
make those sort by real severity and lifecycle position rather than
alphabetically, the viewset annotates ``priority_rank`` and ``status_rank`` onto
the queryset and this ordering filter rewrites those field names transparently.
"""
import django_filters
from rest_framework.filters import OrderingFilter

from .models import Ticket


class TicketFilter(django_filters.FilterSet):
    status = django_filters.CharFilter(field_name="status", lookup_expr="iexact")
    priority = django_filters.CharFilter(field_name="priority", lookup_expr="iexact")
    category = django_filters.NumberFilter(field_name="category_id")
    assigned_to = django_filters.NumberFilter(field_name="assigned_to_id")
    created_by = django_filters.NumberFilter(field_name="created_by_id")
    # "unassigned=true" is a handy queue filter for staff.
    unassigned = django_filters.BooleanFilter(
        field_name="assigned_to", lookup_expr="isnull"
    )

    class Meta:
        model = Ticket
        fields = ["status", "priority", "category", "assigned_to", "created_by"]


class LogicalOrderingFilter(OrderingFilter):
    """Ordering filter that maps ``priority``/``status`` to their rank columns."""

    # Public term -> actual (annotated) field used for sorting.
    remap = {
        "priority": "priority_rank",
        "status": "status_rank",
    }

    def remove_invalid_fields(self, queryset, fields, view, request):
        translated = []
        for term in fields:
            desc = term.startswith("-")
            key = term[1:] if desc else term
            target = self.remap.get(key, key)
            translated.append(f"-{target}" if desc else target)
        # Validate the translated terms against the model/allowed fields.
        valid_fields = {
            field for field, _ in self.get_valid_fields(queryset, view, {"request": request})
        }
        # Allow the annotated rank columns through as well.
        valid_fields.update({"priority_rank", "status_rank"})
        ordering = []
        for term in translated:
            key = term[1:] if term.startswith("-") else term
            if key in valid_fields:
                ordering.append(term)
        return ordering
