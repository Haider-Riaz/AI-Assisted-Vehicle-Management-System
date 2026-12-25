"""Checks the details of an expense."""

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.documents.fields import FileLinkField
from apps.inventory.models import StockCar
from apps.reminders.models import reset_after_service
from apps.shared.fields import ChoiceTextField, MoneyField, OwnedField, check_past_date
from apps.vehicles.models import Vehicle

from .models import Bill, Expense


class ExpenseSerializer(serializers.ModelSerializer):
    """An expense as the pages send and receive it."""

    car = OwnedField(queryset=Vehicle.objects.all())
    category = ChoiceTextField(settings.EXPENSE_CATEGORIES)
    amount = MoneyField(max_value=10_000_000)
    date = serializers.DateField(validators=[check_past_date])
    mileage = serializers.IntegerField(
        min_value=0, max_value=2_000_000, allow_null=True, default=None
    )
    receipt = FileLinkField(allow_null=True, default=None)

    class Meta:
        model = Expense
        fields = ["id", "car", "category", "amount", "date", "note", "mileage", "receipt"]

    def validate(self, values):
        """Compare the car and the mileage reading with what is known."""
        car = values.get("car") or self.instance.car
        if car.archived and car != getattr(self.instance, "car", None):
            raise serializers.ValidationError({"car": "This car is archived"})
        reading = values.get("mileage")
        today = values.get("date") == timezone.localdate()
        if not self.instance and reading is not None and today and reading < car.mileage:
            raise serializers.ValidationError(
                {"mileage": f"The last reading was {car.mileage:,} km"}
            )
        return values

    @transaction.atomic
    def create(self, values):
        """Save the expense, raise the mileage and restart a service reminder."""
        expense = super().create(values)
        if expense.mileage is not None:
            expense.car.record_mileage(expense.mileage)
        self.reset = None
        if expense.category == "Service":
            self.reset = reset_after_service(expense.car, expense.date)
        return expense

    @transaction.atomic
    def update(self, expense, values):
        """Save changes and drop a replaced receipt."""
        old_receipt = expense.receipt
        expense = super().update(expense, values)
        if old_receipt and expense.receipt != old_receipt:
            old_receipt.delete()
        return expense


class BillSerializer(serializers.ModelSerializer):
    """A showroom expense as the pages send and receive it."""

    category = ChoiceTextField(settings.SHOWROOM_CATEGORIES)
    amount = MoneyField(max_value=1_000_000_000)
    date = serializers.DateField(validators=[check_past_date])
    car = OwnedField(queryset=StockCar.objects.all(), allow_null=True, default=None)

    class Meta:
        model = Bill
        fields = ["id", "category", "amount", "date", "note", "car", "paid"]
