"""User-management routes, mounted under ``/api/`` → ``/api/users/``."""
from rest_framework.routers import SimpleRouter

from .views import UserViewSet

router = SimpleRouter()
router.register(r"users", UserViewSet, basename="user")

urlpatterns = router.urls
