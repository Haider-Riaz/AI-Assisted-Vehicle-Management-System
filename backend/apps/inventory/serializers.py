"""Checks the details of a car in stock."""

import re

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.documents.fields import FileLinkField
from apps.shared.fields import ChoiceTextField, MoneyField, check_past_date, money
from apps.shared.models import next_number

from .models import StockCar, StockPhoto, sold

highest_price = 1_000_000_000


class StockCarSerializer(serializers.ModelSerializer):
    """A car in stock as the pages send and receive it."""

    purchase = MoneyField(max_value=highest_price, write_only=True)
    asking = MoneyField(max_value=highest_price)
    supplier_owed = MoneyField(min_value=0, max_value=highest_price, default=0)
    acquired = serializers.DateField(validators=[check_past_date])
    status = serializers.ChoiceField(choices=[*settings.STOCK_STATUSES, sold])
    imported = serializers.BooleanField()

    class Meta:
        model = StockCar
        fields = [
            "id",
            "code",
            "make",
            "model",
            "year",
            "chassis",
            "imported",
            "status",
            "supplier",
            "supplier_owed",
            "acquired",
            "purchase",
            "asking",
            "rate_source",
            "rate_date",
        ]
        read_only_fields = ["code", "rate_source", "rate_date"]

    def to_representation(self, car):
        """Add the costs, which are calculated here and nowhere else."""
        landed = car.landed
        foreign = None
        if car.price:
            foreign = {
                "amount": money(car.price),
                "currency": car.currency,
                "rate": money(car.rate),
            }
        photos = FileLinkField(read_only=True)
        return {
            **super().to_representation(car),
            "costs": {kind: money(amount) for kind, amount in car.costs.items()},
            "landed": money(landed),
            "profit": money(car.asking - landed),
            "foreign": foreign,
            "photos": [photos.to_representation(photo.file) for photo in car.photos.all()],
        }

    def validate_year(self, value):
        """Allow 1950 up to next year's models."""
        newest = timezone.localdate().year + 1
        if not 1950 <= value <= newest:
            raise serializers.ValidationError(f"Enter a year from 1950 to {newest}")
        return value

    def validate_chassis(self, value):
        """Accept each chassis number once per dealership."""
        chassis = value.upper()
        if not re.fullmatch(r"[A-Z0-9-]{6,20}", chassis):
            raise serializers.ValidationError("Use 6 to 20 letters, numbers or dashes")
        same = StockCar.objects.filter(owner=self.context["request"].user, chassis=chassis)
        if self.instance:
            same = same.exclude(pk=self.instance.pk)
        if taken := same.first():
            raise serializers.ValidationError(f"Already in stock as {taken.code}")
        return chassis

    def validate_status(self, value):
        """Only a sale can mark a car as sold, or take that mark away."""
        before = self.instance.status if self.instance else None
        if value != before and sold in (value, before):
            raise serializers.ValidationError("Record or cancel a sale to change this")
        return value

    def validate_acquired(self, value):
        """Keep the purchase before the sale."""
        sale = getattr(self.instance, "sale", None)
        if sale and value > sale.date:
            raise serializers.ValidationError("This is after the car was sold")
        return value

    @transaction.atomic
    def create(self, values):
        """Save the car under the next stock number."""
        return super().create({**values, "number": next_number(values["owner"], "stock")})

    @transaction.atomic
    def update(self, car, values):
        """Save changes, and clear import details that no longer apply."""
        if values.get("purchase", car.purchase) != car.purchase:
            car.price = car.rate = None
            car.currency = ""
        if values.get("imported") is False and car.imported:
            car.forget_import()
            car.charges.all().delete()
        return super().update(car, values)


class PhotoSerializer(serializers.Serializer):
    """An uploaded picture for a car."""

    file = FileLinkField()

    def validate_file(self, file):
        """Accept pictures only, ten for each car."""
        if not file.type.startswith("image/"):
            raise serializers.ValidationError("Choose a JPG or PNG photo")
        if self.context["car"].photos.count() >= 10:
            raise serializers.ValidationError("A car can have 10 photos")
        return file

    def create(self, values):
        """Attach the picture."""
        return StockPhoto.objects.create(car=self.context["car"], file=values["file"])
