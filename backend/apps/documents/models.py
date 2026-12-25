"""Uploaded files and vehicle documents."""

import uuid

from django.core.files.storage import storages
from django.db import models, transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver

from apps.shared.models import OwnedModel
from apps.vehicles.models import Vehicle


def private_storage():
    """Return the folder that no web address points to."""
    return storages["private"]


def random_path(instance, name):
    """Name the stored file without using anything the user typed."""
    key = uuid.uuid4().hex
    return f"{key[:2]}/{key}"


class StoredFile(OwnedModel):
    """A checked upload, kept outside the public site."""

    content = models.FileField(storage=private_storage, upload_to=random_path)
    name = models.CharField(max_length=120)
    type = models.CharField(max_length=40)
    size = models.PositiveIntegerField()

    def is_attached(self, record=None):
        """Tell whether another record already uses this file."""
        links = [
            field
            for field in self._meta.get_fields(include_hidden=True)
            if field.auto_created and field.is_relation
        ]
        for link in links:
            users = link.related_model.objects.filter(**{link.field.name: self})
            if record and isinstance(record, link.related_model):
                users = users.exclude(pk=record.pk)
            if users.exists():
                return True
        return False


@receiver(post_delete, sender=StoredFile)
def remove_content(sender, instance, **options):
    """Delete the bytes once the database has confirmed the deletion."""
    content = instance.content
    transaction.on_commit(lambda: content.storage.delete(content.name))


class Document(OwnedModel):
    """A paper such as an insurance policy."""

    title = models.CharField(max_length=80)
    type = models.CharField(max_length=20)
    car = models.ForeignKey(
        Vehicle, on_delete=models.RESTRICT, null=True, blank=True, related_name="documents"
    )
    issued = models.DateField(null=True, blank=True)
    expires = models.DateField(null=True, blank=True)
    file = models.OneToOneField(StoredFile, on_delete=models.RESTRICT, related_name="+")

    class Meta:
        ordering = ["expires", "created_at"]
