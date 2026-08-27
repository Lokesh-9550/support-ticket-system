"""Authentication and user-management views."""
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsStaffRole

from .models import User
from .serializers import (
    LoginSerializer,
    RegisterSerializer,
    UserCreateSerializer,
    UserSerializer,
    tokens_for_user,
)


def _auth_payload(user):
    """Standard auth response: token pair plus the serialized user."""
    return {**tokens_for_user(user), "user": UserSerializer(user).data}


class RegisterView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        request=RegisterSerializer,
        responses={201: OpenApiResponse(description="Registered; returns tokens + user")},
    )
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(_auth_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        request=LoginSerializer,
        responses={200: OpenApiResponse(description="Authenticated; returns tokens + user")},
    )
    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        return Response(_auth_payload(user), status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses=UserSerializer)
    def get(self, request):
        return Response(UserSerializer(request.user).data)


class UserViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Manage teammates within the requester's organization (staff only).

    Returns a plain array (no pagination) because the frontend consumes
    ``/users/`` as a list for assignee dropdowns and the Workspace screen.
    """

    permission_classes = [IsStaffRole]
    pagination_class = None

    def get_queryset(self):
        user = self.request.user
        qs = User.objects.select_related("organization")
        if user.organization_id:
            qs = qs.filter(organization_id=user.organization_id)
        return qs.order_by("first_name", "last_name", "email")

    def get_serializer_class(self):
        if self.action == "create":
            return UserCreateSerializer
        return UserSerializer

    def perform_destroy(self, instance):
        # Don't let a user delete their own account out from under themselves.
        if instance.pk == self.request.user.pk:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"detail": "You cannot delete your own account."})
        instance.delete()
