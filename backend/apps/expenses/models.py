"""Costs of personal cars."""

from django.db import models
from django.db.models import Count, Sum
from django.db.models.functions import TruncMonth

from apps.documents.models import StoredFile
from apps.inventory.models import StockCar
from apps.shared.models import OwnedModel
from apps.vehicles.models import Vehicle


class Expense(OwnedModel):
    """One payment for one car."""

    car = models.ForeignKey(Vehicle, on_delete=models.RESTRICT, related_name="expenses")
    category = models.CharField(max_length=20)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField()
    note = models.CharField(max_length=120)
    mileage = models.PositiveIntegerField(null=True, blank=True)
    receipt = models.OneToOneField(
        StoredFile, on_delete=models.RESTRICT, null=True, blank=True, related_name="+"
    )

    class Meta:
        ordering = ["-date", "-created_at"]
        indexes = [models.Index(fields=["owner", "-date"])]
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="expense_above_zero")
        ]


class Bill(OwnedModel):
    """A showroom cost, either general or for one car in stock."""

    category = models.CharField(max_length=20)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField()
    note = models.CharField(max_length=120)
    car = models.ForeignKey(
        StockCar, on_delete=models.RESTRICT, null=True, blank=True, related_name="bills"
    )
    paid = models.BooleanField(default=True)

    class Meta:
        ordering = ["-date", "-created_at"]
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="bill_above_zero")
        ]


def monthly_totals(owner):
    """Add up expenses by month, car and category."""
    rows = (
        Expense.objects.filter(owner=owner)
        .order_by()
        .annotate(month=TruncMonth("date"))
        .values("month", "car", "category")
        .annotate(amount=Sum("amount"), count=Count("id"))
        .order_by("month")
    )
    return [
        {**row, "month": f"{row['month']:%Y-%m}", "amount": float(row["amount"])} for row in rows
    ]
