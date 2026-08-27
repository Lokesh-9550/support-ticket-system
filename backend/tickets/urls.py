"""Ticket, category and stats routes, mounted under ``/api/``."""
from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import CategoryViewSet, TicketViewSet, stats

router = SimpleRouter()
router.register(r"tickets", TicketViewSet, basename="ticket")
router.register(r"categories", CategoryViewSet, basename="category")

urlpatterns = [
    path("stats/", stats, name="stats"),
]
urlpatterns += router.urls
