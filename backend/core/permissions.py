"""Role-based DRF permissions.

Roles live on the user model (``ADMIN`` / ``AGENT`` / ``CUSTOMER``). Staff means
ADMIN or AGENT — the people who work the queue. Customers can only see and act
on their own tickets, which is enforced in the viewset querysets rather than
here.
"""
from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsStaffRole(BasePermission):
    """Allow only ADMIN or AGENT users."""

    message = "Staff access (agent or admin) is required for this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_staff_member)


class IsAdminRole(BasePermission):
    """Allow only ADMIN users."""

    message = "Administrator access is required for this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_admin_role)


class IsAdminOrReadOnly(BasePermission):
    """Read for any authenticated user; writes for admins only."""

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return user.is_admin_role
