"""Checks customers, sales and payments."""

import re

from django.conf import settings
from django.db import transaction
from rest_framework import serializers

from apps.inventory.models import StockCar, sold
from apps.inventory.serializers import highest_price
from apps.shared.fields import ChoiceTextField, MoneyField, OwnedField, check_past_date, money
from apps.shared.models import next_number

from .models import Customer, Payment, Sale


class CustomerSerializer(serializers.ModelSerializer):
    """A customer as the pages send and receive it."""

    class Meta:
        model = Customer
        fields = ["id", "name", "phone", "email", "city"]

    def validate_phone(self, value):
        """Check the shape of a phone number."""
        if not re.fullmatch(r"\+?[\d\s-]{10,16}", value, re.ASCII):
            raise serializers.ValidationError("Enter a phone number, like 0300 1234567")
        return value


class PaymentSerializer(serializers.ModelSerializer):
    """A payment for the sale given in the context."""

    amount = MoneyField(max_value=highest_price)
    date = serializers.DateField(validators=[check_past_date])
    method = ChoiceTextField(settings.PAYMENT_METHODS)

    class Meta:
        model = Payment
        fields = ["id", "date", "amount", "method"]

    def validate(self, values):
        """Stay within the balance and after the sale."""
        sale = self.context["sale"]
        if values["date"] < sale.date:
            raise serializers.ValidationError({"date": "This is before the sale"})
        if values["amount"] > sale.balance:
            left = f"{sale.balance:,.2f}".removesuffix(".00")
            raise serializers.ValidationError({"amount": f"Only PKR {left} is left to pay"})
        return values


class SaleSerializer(serializers.ModelSerializer):
    """A sale with its deposit, for a known or a new customer."""

    car = OwnedField(queryset=StockCar.objects.all())
    customer = OwnedField(queryset=Customer.objects.all(), required=False)
    new_customer = serializers.DictField(write_only=True, required=False)
    price = MoneyField(max_value=highest_price)
    deposit = MoneyField(min_value=0, max_value=highest_price, write_only=True, default=0)
    method = ChoiceTextField(
        settings.PAYMENT_METHODS, write_only=True, default=settings.PAYMENT_METHODS[0]
    )
    date = serializers.DateField(validators=[check_past_date])

    class Meta:
        model = Sale
        fields = ["id", "code", "car", "customer", "new_customer", "price", "deposit"]
        fields += ["method", "date"]
        read_only_fields = ["code"]

    def to_representation(self, sale):
        """Add the figures, which are calculated here and nowhere else."""
        return {
            **super().to_representation(sale),
            "payments": PaymentSerializer(sale.payments.all(), many=True).data,
            "paid": money(sale.paid),
            "balance": money(sale.balance),
            "cost": money(sale.car.landed),
            "linked": money(sale.car.linked),
            "profit": money(sale.profit),
        }

    def validate(self, values):
        """Check the car, the dates, the deposit and the customer."""
        check_ready(values["car"])
        if values["date"] < values["car"].acquired:
            raise serializers.ValidationError({"date": "This is before the car was bought"})
        if values["deposit"] > values["price"]:
            raise serializers.ValidationError(
                {"deposit": "The deposit cannot be more than the price"}
            )
        if "new_customer" in values:
            person = CustomerSerializer(data=values["new_customer"], context=self.context)
            person.is_valid(raise_exception=True)
            values["new_customer"] = person.validated_data
        elif not values.get("customer"):
            raise serializers.ValidationError({"customer": "Choose a customer"})
        return values

    @transaction.atomic
    def create(self, values):
        """Save customer, sale, payment and status together, or nothing at all."""
        owner, deposit = values["owner"], values.pop("deposit")
        method, person = values.pop("method"), values.pop("new_customer", None)

        # two people may sell the same car at once
        car = StockCar.objects.select_for_update().get(pk=values["car"].pk)
        check_ready(car)
        if person:
            values["customer"] = Customer.objects.create(owner=owner, **person)
        sale = Sale.objects.create(**{**values, "car": car}, number=next_number(owner, "sale"))
        if deposit:
            Payment.objects.create(
                owner=owner, sale=sale, date=sale.date, amount=deposit, method=method
            )
        car.status = sold
        car.save(update_fields=["status", "updated_at"])
        return sale


def check_ready(car):
    """Only cars on the floor can be sold, and only once."""
    if car.status == sold:
        raise serializers.ValidationError({"car": "This car is already sold"})
    if car.status == "In transit":
        raise serializers.ValidationError({"car": "This car is still in transit"})
