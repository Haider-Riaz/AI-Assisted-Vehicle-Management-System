"""Stock addresses of the API."""

from django.db import transaction
from django.db.models import RestrictedError
from django.shortcuts import get_object_or_404
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.importcost.calculator import ImportCostSerializer
from apps.shared.views import DealerViewSet

from .models import StockCar
from .serializers import PhotoSerializer, StockCarSerializer


class InventoryViewSet(DealerViewSet):
    """Adds, edits and removes cars in stock."""

    model = StockCar
    serializer_class = StockCarSerializer

    def get_queryset(self):
        return super().get_queryset().prefetch_related("charges", "photos__file", "bills")

    def reply(self, car, status=200):
        """Return the car as it is now."""
        return Response(self.get_serializer(self.get_queryset().get(pk=car.pk)).data, status)

    def destroy(self, request, pk):
        """Remove a car that was added by mistake."""
        car = self.get_object()
        files = [photo.file for photo in car.photos.all()]
        try:
            with transaction.atomic():
                car.delete()
                for file in files:
                    file.delete()
        except RestrictedError:
            return Response(
                {"detail": "This car has a sale or expenses, so it cannot be deleted"}, status=400
            )
        return Response(status=204)

    @action(detail=True, methods=["post"], url_path="import-costs")
    def import_costs(self, request, pk):
        """Calculate and save the landed cost."""
        car = self.get_object()
        if not car.imported:
            return Response({"detail": "This car is local, so it has no import costs"}, status=400)
        serializer = ImportCostSerializer(car, data=request.data)
        serializer.is_valid(raise_exception=True)
        return self.reply(serializer.save())

    @action(detail=True, methods=["post"])
    def photos(self, request, pk):
        """Attach an uploaded photo."""
        car = self.get_object()
        context = {**self.get_serializer_context(), "car": car}
        serializer = PhotoSerializer(data=request.data, context=context)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.reply(car, 201)

    @action(detail=True, methods=["delete"], url_path="photos/<uuid:file_id>")
    def remove_photo(self, request, pk, file_id):
        """Delete one photo."""
        photo = get_object_or_404(self.get_object().photos, file_id=file_id)
        photo.file.delete()
        return Response(status=204)
