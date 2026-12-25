"""Input fields used by several apps."""

import datetime
from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

oldest_date = datetime.date(1950, 1, 1)


class OwnedField(serializers.PrimaryKeyRelatedField):
    """A link that only accepts records of the signed-in user."""

    def get_queryset(self):
        return super().get_queryset().filter(owner=self.context["request"].user)


class MoneyField(serializers.DecimalField):
    """An amount above zero, sent to the pages as a number."""

    def __init__(self, **options):
        limits = {"max_digits": 12, "decimal_places": 2, "min_value": Decimal("0.01")}
        super().__init__(**{**limits, **options})

    def to_representation(self, value):
        return float(value)


def money(value):
    """Send a calculated amount to the pages as a number."""
    return float(value)


class ChoiceTextField(serializers.ChoiceField):
    """One text out of a list."""

    def __init__(self, choices, **options):
        super().__init__(choices=list(choices), **options)


def check_past_date(value):
    """Refuse dates in the future or before 1950."""
    if value > timezone.localdate():
        raise serializers.ValidationError("Choose today or an earlier date")
    if value < oldest_date:
        raise serializers.ValidationError("Choose a date after 1949")
