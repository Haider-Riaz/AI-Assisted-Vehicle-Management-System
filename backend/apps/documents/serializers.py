"""Checks the details of a document."""

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.reminders.models import Reminder
from apps.shared.fields import ChoiceTextField, OwnedField, check_past_date
from apps.vehicles.models import Vehicle

from .fields import FileLinkField
from .models import Document


class DocumentSerializer(serializers.ModelSerializer):
    """A document as the pages send and receive it."""

    type = ChoiceTextField(settings.DOCUMENT_TYPES)
    car = OwnedField(queryset=Vehicle.objects.all(), allow_null=True, default=None)
    issued = serializers.DateField(allow_null=True, default=None, validators=[check_past_date])
    file = FileLinkField()
    remind = serializers.BooleanField(write_only=True, default=False)

    class Meta:
        model = Document
        fields = ["id", "title", "type", "car", "issued", "expires", "file", "remind"]

    def validate(self, values):
        """Expiry comes after issue."""
        issued = values.get("issued", getattr(self.instance, "issued", None))
        expires = values.get("expires", getattr(self.instance, "expires", None))
        if issued and expires and expires <= issued:
            raise serializers.ValidationError({"expires": "Expiry must be after the issue date"})
        return values

    @transaction.atomic
    def create(self, values):
        """Save the document, with a renewal reminder when asked."""
        remind = values.pop("remind")
        document = super().create(values)
        if remind and document.car and document.expires and document.expires > timezone.localdate():
            Reminder.objects.create(
                owner=document.owner,
                title=f"Renew {document.type.lower()}",
                car=document.car,
                type="Document",
                date=document.expires,
                lead_days=30,
            )
        return document

    @transaction.atomic
    def update(self, document, values):
        """Save changes and drop a replaced file."""
        values.pop("remind", None)
        old_file = document.file
        document = super().update(document, values)
        if document.file != old_file:
            old_file.delete()
        return document
