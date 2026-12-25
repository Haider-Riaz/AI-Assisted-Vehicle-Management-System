"""Checks the details of a car."""

import re

from django.conf import settings
from django.utils import timezone
from rest_framework import serializers

from apps.shared.fields import ChoiceTextField

from .models import Vehicle


class VehicleSerializer(serializers.ModelSerializer):
    """A car as the pages send and receive it."""

    fuel = ChoiceTextField(settings.FUEL_TYPES)
    ownership = ChoiceTextField(settings.OWNERSHIP_TYPES)
    mileage = serializers.IntegerField(min_value=0, max_value=2_000_000)

    class Meta:
        model = Vehicle
        fields = [
            "id",
            "make",
            "model",
            "year",
            "plate",
            "chassis",
            "mileage",
            "fuel",
            "ownership",
            "archived",
        ]

    def validate_year(self, value):
        """Allow 1950 up to next year's models."""
        newest = timezone.localdate().year + 1
        if not 1950 <= value <= newest:
            raise serializers.ValidationError(f"Enter a year from 1950 to {newest}")
        return value

    def validate_plate(self, value):
        """Store plates in one form, and once per owner."""
        plate = " ".join(value.upper().split())
        same = Vehicle.objects.filter(owner=self.context["request"].user, plate=plate)
        if self.instance:
            same = same.exclude(pk=self.instance.pk)
        if same.exists():
            raise serializers.ValidationError("You already have a car with this number")
        return plate

    def validate_chassis(self, value):
        """Check the characters of a chassis number."""
        if value and not re.fullmatch(r"[A-Z0-9-]{6,20}", value.upper()):
            raise serializers.ValidationError("Use 6 to 20 letters, numbers or dashes")
        return value.upper()
