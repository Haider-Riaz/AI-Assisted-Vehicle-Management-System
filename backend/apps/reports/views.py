"""Everything a dashboard needs in one reply."""

from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsDealer, IsPersonalOwner
from apps.documents.views import DocumentViewSet
from apps.expenses.models import monthly_totals
from apps.expenses.views import BillViewSet, ExpenseViewSet
from apps.inventory.views import InventoryViewSet
from apps.reminders.alerts import open_alerts
from apps.reminders.serializers import AlertSerializer
from apps.reminders.views import ReminderViewSet
from apps.sales.views import CustomerViewSet, SaleViewSet
from apps.vehicles.views import VehicleViewSet


class RecordsView(APIView):
    """Reads each part through the same owner filter as its own address."""

    parts = {}

    def rows(self, name):
        """Return the user's own records of one kind."""
        return self.parts[name](request=self.request, kwargs={}).get_queryset()

    def read(self):
        """Return every kind of record, loaded once."""
        return {name: list(self.rows(name)) for name in self.parts}

    def send(self, records):
        """Turn records into the shape the pages use."""
        context = {"request": self.request}
        return {
            name: self.parts[name].serializer_class(rows, many=True, context=context).data
            for name, rows in records.items()
        }


class PersonalRecordsView(RecordsView):
    """Returns the records and monthly totals of a personal owner."""

    permission_classes = [IsPersonalOwner]
    parts = {
        "cars": VehicleViewSet,
        "expenses": ExpenseViewSet,
        "reminders": ReminderViewSet,
        "documents": DocumentViewSet,
    }

    def get(self, request):
        context = {"request": request}
        alerts = AlertSerializer(open_alerts(request.user), many=True, context=context)
        return Response(
            {
                **self.send(self.read()),
                "totals": monthly_totals(request.user),
                "alerts": alerts.data,
            }
        )


class DealerRecordsView(RecordsView):
    """Returns the records of a dealership."""

    permission_classes = [IsDealer]
    parts = {
        "stock": InventoryViewSet,
        "customers": CustomerViewSet,
        "sales": SaleViewSet,
        "bills": BillViewSet,
    }

    def get(self, request):
        return Response(self.send(self.read()))
