"""Link from a record to its uploaded file."""

from rest_framework import serializers

from apps.shared.fields import OwnedField

from .models import StoredFile


class FileLinkField(OwnedField):
    """Accepts the id of the user's own unused upload and returns its details."""

    def __init__(self, **options):
        if not options.get("read_only"):
            options.setdefault("queryset", StoredFile.objects.all())
        super().__init__(**options)

    def use_pk_only_optimization(self):
        return False

    def to_internal_value(self, data):
        file = super().to_internal_value(data)
        if file.is_attached(self.parent.instance):
            raise serializers.ValidationError("This file already belongs to another record")
        return file

    def to_representation(self, value):
        return {"id": str(value.pk), "name": value.name, "type": value.type, "size": value.size}
