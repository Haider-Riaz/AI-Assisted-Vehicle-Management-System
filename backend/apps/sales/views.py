"""Customer and sale addresses of the API."""

from django.db import transaction
from django.db.models import RestrictedError
from django.shortcuts import get_object_or_404
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.shared.views import DealerViewSet

from .models import Customer, Sale
from .serializers import CustomerSerializer, PaymentSerializer, SaleSerializer


class CustomerViewSet(DealerViewSet):
    """Adds, edits and deletes customers."""

    model = Customer
    serializer_class = CustomerSerializer

    def destroy(self, request, pk):
        """Delete a customer who has bought nothing."""
        try:
            self.get_object().delete()
        except RestrictedError:
            return Response(
                {"detail": "This customer has a sale, so they cannot be deleted"}, status=400
            )
        return Response(status=204)


class SaleViewSet(DealerViewSet):
    """Records and cancels sales, and their payments."""

    model = Sale
    serializer_class = SaleSerializer
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        related = ["payments", "car__charges", "car__bills"]
        rows = super().get_queryset().select_related("car", "customer")
        return rows.prefetch_related(*related)

    @transaction.atomic
    def perform_destroy(self, sale):
        """Cancel a sale: its payments go and the car returns to stock."""
        car = sale.car
        sale.delete()
        car.status = "In stock"
        car.save(update_fields=["status", "updated_at"])

    @action(detail=True, methods=["post"])
    def payments(self, request, pk):
        """Add a payment."""
        with transaction.atomic():
            # two payments at once must not pass the balance
            sale = get_object_or_404(Sale.objects.select_for_update(), pk=pk, owner=request.user)
            serializer = PaymentSerializer(data=request.data, context={"sale": sale})
            serializer.is_valid(raise_exception=True)
            serializer.save(owner=request.user, sale=sale)
        return Response(self.get_serializer(self.get_object()).data, status=201)

    @action(detail=True, methods=["delete"], url_path="payments/<uuid:payment_id>")
    def remove_payment(self, request, pk, payment_id):
        """Delete a payment that was entered by mistake."""
        get_object_or_404(self.get_object().payments, pk=payment_id).delete()
        return Response(status=204)
