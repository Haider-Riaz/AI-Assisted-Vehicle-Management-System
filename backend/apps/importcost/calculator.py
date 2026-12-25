"""Import cost calculator (UC4).

landed cost = foreign price x exchange rate + every charge in PKR
"""

from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db import transaction
from rest_framework import serializers

from apps.inventory.models import ImportCharge
from apps.inventory.serializers import highest_price
from apps.shared.fields import ChoiceTextField, MoneyField, check_past_date

by_hand = "Entered by hand"


def purchase_in_pkr(price, rate):
    """Convert a foreign price to whole rupees."""
    return (price * rate).quantize(Decimal(1), rounding=ROUND_HALF_UP)


class ImportCostSerializer(serializers.Serializer):
    """The costs of one imported car."""

    price = MoneyField(max_digits=13, max_value=10_000_000_000)
    currency = ChoiceTextField(settings.CURRENCIES)
    rate = serializers.DecimalField(
        max_digits=10, decimal_places=4, min_value=Decimal("0.0001"), default=Decimal(1)
    )
    charges = serializers.DictField(
        child=MoneyField(min_value=0, max_value=highest_price), default=dict
    )
    rate_source = serializers.CharField(max_length=160)
    rate_date = serializers.DateField(allow_null=True, default=None, validators=[check_past_date])

    def validate_charges(self, value):
        """Refuse charges that are not in the settings."""
        if unknown := set(value) - set(settings.IMPORT_CHARGES):
            raise serializers.ValidationError(f"Unknown charge: {sorted(unknown)[0][:20]}")
        return value

    def validate(self, values):
        """Check what depends on more than one field."""
        if values["currency"] == "PKR":
            values["rate"] = Decimal(1)
        values["purchase"] = purchase_in_pkr(values["price"], values["rate"])
        if not 0 < values["purchase"] <= highest_price:
            raise serializers.ValidationError({"price": "Check the price and the rate"})
        if values["rate_source"] != by_hand and not values["rate_date"]:
            raise serializers.ValidationError({"rate_date": "Choose a date"})
        return values

    @transaction.atomic
    def update(self, car, values):
        """Replace the costs of the car."""
        charges = values.pop("charges")
        for name, value in values.items():
            setattr(car, name, value)
        car.save()
        car.charges.all().delete()
        ImportCharge.objects.bulk_create(
            ImportCharge(car=car, kind=kind, amount=amount)
            for kind, amount in charges.items()
            if amount
        )
        return car
