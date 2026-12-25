"""Checks the details of a reminder."""

from django.conf import settings
from django.utils import timezone
from rest_framework import serializers

from apps.shared.fields import ChoiceTextField, OwnedField
from apps.vehicles.models import Vehicle

from .models import Alert, Reminder


class ReminderSerializer(serializers.ModelSerializer):
    """A reminder as the pages send and receive it."""

    car = OwnedField(queryset=Vehicle.objects.all())
    type = ChoiceTextField(settings.REMINDER_TYPES)
    mileage = serializers.IntegerField(
        min_value=1, max_value=2_000_000, allow_null=True, default=None
    )
    every_months = serializers.IntegerField(min_value=0, max_value=60, default=0)
    every_km = serializers.IntegerField(min_value=0, max_value=100_000, default=0)
    lead_days = serializers.IntegerField(min_value=0, max_value=90, default=14)

    class Meta:
        model = Reminder
        fields = [
            "id",
            "title",
            "car",
            "type",
            "date",
            "mileage",
            "every_months",
            "every_km",
            "lead_days",
            "email",
            "done_on",
        ]
        read_only_fields = ["done_on"]

    def validate(self, values):
        """Ask for at least one trigger, and only for triggers still ahead."""

        def new(name):
            return values.get(name, getattr(self.instance, name, None))

        def old(name):
            return getattr(self.instance, name, None)

        date, mileage, car = new("date"), new("mileage"), new("car")
        if not date and not mileage:
            raise serializers.ValidationError({"date": "Set a date, a mileage or both"})
        if date and date != old("date") and date < timezone.localdate():
            raise serializers.ValidationError({"date": "Choose today or a later date"})
        if mileage and mileage != old("mileage") and mileage <= car.mileage:
            raise serializers.ValidationError({"mileage": f"Enter more than {car.mileage:,} km"})
        if car.archived and car != old("car"):
            raise serializers.ValidationError({"car": "This car is archived"})
        return values


class AlertSerializer(serializers.ModelSerializer):
    """An alert as the pages receive it."""

    title = serializers.CharField(source="reminder.title")
    car = serializers.CharField(source="reminder.car")
    text = serializers.SerializerMethodField()

    class Meta:
        model = Alert
        fields = ["id", "reminder", "title", "car", "stage", "text", "email_state"]

    def get_text(self, alert):
        """Say how far away the reminder is today."""
        return alert.reminder.describe(timezone.localdate())
