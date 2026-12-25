"""Car addresses of the API."""

from apps.shared.views import OwnedViewSet

from .models import Vehicle
from .serializers import VehicleSerializer


class VehicleViewSet(OwnedViewSet):
    """Adds, edits and archives cars. Cars are never deleted, so history is kept."""

    model = Vehicle
    serializer_class = VehicleSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]
