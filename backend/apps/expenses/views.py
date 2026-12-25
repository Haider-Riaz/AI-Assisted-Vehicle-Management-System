"""Expense addresses of the API."""

from django.db import transaction
from rest_framework.response import Response

from apps.shared.views import DealerViewSet, OwnedViewSet

from .models import Bill, Expense
from .serializers import BillSerializer, ExpenseSerializer


class ExpenseViewSet(OwnedViewSet):
    """Logs, edits and deletes expenses."""

    model = Expense
    serializer_class = ExpenseSerializer

    def get_queryset(self):
        return super().get_queryset().select_related("receipt")

    def create(self, request):
        """Save an expense and name the reminder it restarted."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        reset = serializer.reset
        return Response({**serializer.data, "reset": reset and reset.title}, status=201)

    @transaction.atomic
    def perform_destroy(self, expense):
        receipt = expense.receipt
        expense.delete()
        if receipt:
            receipt.delete()


class BillViewSet(DealerViewSet):
    """Logs, edits and deletes showroom expenses."""

    model = Bill
    serializer_class = BillSerializer
