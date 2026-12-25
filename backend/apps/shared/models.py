"""Base of every private record."""

import uuid

from django.conf import settings
from django.db import models


class OwnedModel(models.Model):
    """A record that belongs to one user."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Counter(models.Model):
    """The last number given out, so that numbers are never used twice."""

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    kind = models.CharField(max_length=20)
    last = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["owner", "kind"], name="one_counter_each")]


def next_number(owner, kind):
    """Give out the next number. Call it inside a transaction."""
    Counter.objects.get_or_create(owner=owner, kind=kind)
    counter = Counter.objects.select_for_update().get(owner=owner, kind=kind)
    counter.last += 1
    counter.save(update_fields=["last"])
    return counter.last
