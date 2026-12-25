"""Cars that a dealership buys and sells."""

from django.db import models

from apps.documents.models import StoredFile
from apps.shared.models import OwnedModel

sold = "Sold"


class StockCar(OwnedModel):
    """A car in stock, with what it cost."""

    number = models.PositiveIntegerField()
    make = models.CharField(max_length=40)
    model = models.CharField(max_length=40)
    year = models.PositiveSmallIntegerField()
    chassis = models.CharField(max_length=20)
    imported = models.BooleanField()
    status = models.CharField(max_length=20)
    supplier = models.CharField(max_length=80)
    supplier_owed = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    acquired = models.DateField()
    purchase = models.DecimalField(max_digits=12, decimal_places=2)
    asking = models.DecimalField(max_digits=12, decimal_places=2)

    # imported cars only
    price = models.DecimalField(max_digits=13, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=3, blank=True)
    rate = models.DecimalField(max_digits=10, decimal_places=4, null=True, blank=True)
    rate_source = models.CharField(max_length=160, blank=True)
    rate_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-acquired", "-number"]
        constraints = [
            models.UniqueConstraint(fields=["owner", "chassis"], name="one_chassis_per_owner"),
            models.UniqueConstraint(fields=["owner", "number"], name="one_stock_number"),
        ]

    def __str__(self):
        return f"{self.make} {self.model} {self.year}"

    @property
    def code(self):
        """Return the stock number people see."""
        return f"S-{self.number:03}"

    @property
    def costs(self):
        """List each part of the cost."""
        return {"purchase": self.purchase, **{row.kind: row.amount for row in self.charges.all()}}

    @property
    def landed(self):
        """Add up the purchase price and every charge."""
        return sum(self.costs.values())

    @property
    def linked(self):
        """Add up the showroom expenses recorded against this car."""
        return sum(bill.amount for bill in self.bills.all())

    def forget_import(self):
        """Clear the exchange details after the purchase price was typed by hand."""
        self.price = self.rate = self.rate_date = None
        self.currency = self.rate_source = ""


class ImportCharge(models.Model):
    """One charge of an imported car. The kinds are listed in the settings."""

    car = models.ForeignKey(StockCar, on_delete=models.CASCADE, related_name="charges")
    kind = models.CharField(max_length=20)
    amount = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["car", "kind"], name="one_charge_of_each_kind"),
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="charge_above_zero"),
        ]


class StockPhoto(models.Model):
    """A picture of a car in stock."""

    car = models.ForeignKey(StockCar, on_delete=models.CASCADE, related_name="photos")
    file = models.OneToOneField(StoredFile, on_delete=models.CASCADE, related_name="+")

    class Meta:
        ordering = ["pk"]
