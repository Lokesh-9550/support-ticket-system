"""Project-wide pagination."""
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class StandardPagination(PageNumberPagination):
    """
    Page-number pagination matching the frontend contract.

    The tickets list expects ``{count, results, ...}``. Page size defaults to 10
    (mirrors ``PAGE_SIZE`` in the React app) and may be overridden per request
    with ``?page_size=`` up to a sane maximum.
    """

    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100

    def get_paginated_response(self, data):
        return Response(
            {
                "count": self.page.paginator.count,
                "num_pages": self.page.paginator.num_pages,
                "current_page": self.page.number,
                "page_size": self.get_page_size(self.request),
                "next": self.get_next_link(),
                "previous": self.get_previous_link(),
                "results": data,
            }
        )
