"""Customers, sales and payments."""

from django.db import models

from apps.inventory.models import StockCar
from apps.shared.models import OwnedModel


class Customer(OwnedModel):
    """A person who buys from the dealership."""

    name = models.CharField(max_length=80)
    phone = models.CharField(max_length=16)
    email = models.EmailField(max_length=254, blank=True)
    city = models.CharField(max_length=60, blank=True)

    class Meta:
        ordering = ["name"]


class Sale(OwnedModel):
    """One car sold to one customer."""

    number = models.PositiveIntegerField()
    car = models.OneToOneField(StockCar, on_delete=models.RESTRICT, related_name="sale")
    customer = models.ForeignKey(Customer, on_delete=models.RESTRICT, related_name="sales")
    date = models.DateField()
    price = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        ordering = ["-date", "-number"]
        constraints = [
            models.UniqueConstraint(fields=["owner", "number"], name="one_sale_number"),
            models.CheckConstraint(condition=models.Q(price__gt=0), name="sale_above_zero"),
        ]

    @property
    def code(self):
        """Return the sale number people see."""
        return f"A-{self.number:03}"

    @property
    def paid(self):
        """Add up the payments."""
        return sum(payment.amount for payment in self.payments.all())

    @property
    def balance(self):
        """Return what the customer still owes."""
        return self.price - self.paid

    @property
    def profit(self):
        """Take the cost of the car and its showroom expenses from the price."""
        return self.price - self.car.landed - self.car.linked


class Payment(OwnedModel):
    """Money received for a sale."""

    sale = models.ForeignKey(Sale, on_delete=models.CASCADE, related_name="payments")
    date = models.DateField()
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    method = models.CharField(max_length=20)

    class Meta:
        ordering = ["date", "created_at"]
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="payment_above_zero")
        ]
