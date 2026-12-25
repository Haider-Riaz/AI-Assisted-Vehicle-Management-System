"""Stock and import cost tests (FR6, FR8, UC3, UC4)."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.importcost.calculator import ImportCostSerializer, purchase_in_pkr
from apps.inventory.models import StockCar

today = timezone.localdate()
costs = {
    "price": "1550000",
    "currency": "JPY",
    "rate": "1.95",
    "charges": {"freight": "360000", "duty": "1850000", "taxes": "980000.50", "other": "0"},
    "rate_source": "Customs notice 12",
    "rate_date": "2026-01-01",
}


@pytest.fixture
def imported_car(make_user):
    """Return an imported car without import costs."""
    return StockCar.objects.create(
        owner=make_user("dealer@example.com", "Dealership"),
        number=1,
        make="Toyota",
        model="Aqua",
        year=2020,
        chassis="NHP10-000001",
        imported=True,
        status="In stock",
        supplier="Sample Exporter",
        acquired=today,
        purchase=1000,
        asking=4600000,
    )


def save_costs(car, **changes):
    """Check the costs and save them on the car."""
    serializer = ImportCostSerializer(car, data={**costs, **changes})
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return StockCar.objects.get(pk=car.pk)


# landed cost
@pytest.mark.parametrize(
    "price, rate, result",
    [
        ("1550000", "1.95", 3022500),
        ("1", "0.5", 1),
        ("1", "1.4999", 1),
        ("9999.99", "280.5", 2804997),
    ],
)
def test_purchase_in_pkr(price, rate, result):
    """T-IMP-01"""
    assert purchase_in_pkr(Decimal(price), Decimal(rate)) == result


def test_formula_adds_every_part(imported_car):
    """T-IMP-08"""
    car = save_costs(imported_car)
    assert car.costs == {
        "purchase": 3022500,
        "freight": 360000,
        "duty": 1850000,
        "taxes": Decimal("980000.50"),
    }
    assert car.landed == Decimal("6212500.50")


def test_price_in_pkr_is_not_converted(imported_car):
    """T-IMP-09"""
    car = save_costs(imported_car, currency="PKR", price="2500000", rate="9", charges={})
    assert (car.rate, car.landed) == (1, 2500000)


@pytest.mark.parametrize("price, valid", [("1000000000", True), ("1000000001", False)])
def test_highest_purchase_price(price, valid):
    """T-IMP-10"""
    serializer = ImportCostSerializer(data={**costs, "currency": "PKR", "price": price})
    assert serializer.is_valid() is valid


@pytest.mark.parametrize("days, valid", [(0, True), (1, False)])
def test_date_of_the_rates(days, valid):
    """T-IMP-11"""
    date = str(today + timedelta(days=days))
    assert ImportCostSerializer(data={**costs, "rate_date": date}).is_valid() is valid
