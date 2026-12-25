"""Personal cars."""

from django.db import models
from django.db.models.functions import Greatest

from apps.shared.models import OwnedModel


class Vehicle(OwnedModel):
    """A car of a personal owner."""

    make = models.CharField(max_length=40)
    model = models.CharField(max_length=40)
    year = models.PositiveSmallIntegerField()
    plate = models.CharField(max_length=12)
    chassis = models.CharField(max_length=20, blank=True)
    mileage = models.PositiveIntegerField()
    fuel = models.CharField(max_length=20)
    ownership = models.CharField(max_length=20)
    archived = models.BooleanField(default=False)

    class Meta:
        ordering = ["archived", "created_at"]
        constraints = [
            models.UniqueConstraint(fields=["owner", "plate"], name="one_plate_per_owner")
        ]

    def __str__(self):
        return f"{self.make} {self.model}"

    def record_mileage(self, reading):
        """Raise the mileage to a newer reading, and never lower it."""
        Vehicle.objects.filter(pk=self.pk).update(mileage=Greatest("mileage", reading))
        self.refresh_from_db(fields=["mileage"])
