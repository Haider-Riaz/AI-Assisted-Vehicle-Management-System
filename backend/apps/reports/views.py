"""Everything a dashboard needs in one reply, and the monthly PDF."""

import datetime

from django.http import HttpResponse
from django.utils import timezone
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
from apps.shared.fields import money
from apps.vehicles.views import VehicleViewSet

from .dealer import empty_month, money_position, monthly_report
from .pdf import month_pdf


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
    """Returns the records and figures of a dealership."""

    permission_classes = [IsDealer]
    parts = {
        "stock": InventoryViewSet,
        "customers": CustomerViewSet,
        "sales": SaleViewSet,
        "bills": BillViewSet,
    }

    def get(self, request):
        records = self.read()
        months = monthly_report(records["sales"], records["bills"])
        position = money_position(records["stock"], records["sales"], records["bills"])
        return Response(
            {
                **self.send(records),
                "months": {
                    month: {name: money(value) for name, value in row.items()}
                    for month, row in months.items()
                },
                "position": {name: money(value) for name, value in position.items()},
            }
        )


class DealerPdfView(DealerRecordsView):
    """Sends the report of one month as a PDF."""

    def get(self, request, year, month):
        if not (1950 <= year <= 2100 and 1 <= month <= 12):
            return Response({"detail": "Not found"}, status=404)
        records = self.read()
        sales, bills = records["sales"], records["bills"]
        first = datetime.date(year, month, 1)
        key = f"{first:%Y-%m}"
        content = month_pdf(
            request.user.showroom,
            first,
            timezone.localdate(),
            monthly_report(sales, bills).get(key, empty_month()),
            money_position(records["stock"], sales, bills),
            [sale for sale in sales if f"{sale.date:%Y-%m}" == key],
        )
        reply = HttpResponse(content, content_type="application/pdf")
        reply["Content-Disposition"] = f'attachment; filename="report-{key}.pdf"'
        return reply
