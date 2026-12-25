"""Base of the private record addresses."""

from rest_framework.viewsets import ModelViewSet

from apps.accounts.permissions import IsDealer, IsPersonalOwner


class OwnedViewSet(ModelViewSet):
    """Works on the signed-in user's own records and hides all others."""

    model = None
    permission_classes = [IsPersonalOwner]
    lookup_value_converter = "uuid"
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return self.model.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class DealerViewSet(OwnedViewSet):
    """The same rules for dealership records."""

    permission_classes = [IsDealer]
