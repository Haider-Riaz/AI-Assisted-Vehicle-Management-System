"""Car tests (FR2)."""

import pytest
from django.utils import timezone

from apps.vehicles.models import Vehicle

next_year = timezone.localdate().year + 1


def test_new_account_is_empty(owner):
    """T-VEH-01"""
    assert not any(owner.records().values())


def test_add_edit_archive(owner):
    """T-VEH-02"""
    car = owner.add("vehicles", plate=" lea   4271 ", chassis="abc-12345")
    assert (car["plate"], car["chassis"]) == ("LEA 4271", "ABC-12345")
    assert owner.edit("vehicles", car["id"], archived=True).json()["archived"] is True
    assert owner.edit("vehicles", car["id"], mileage=100).json()["mileage"] == 100


@pytest.mark.parametrize("year", [1950, next_year])
@pytest.mark.parametrize("mileage", [0, 2_000_000])
def test_limits_accepted(owner, year, mileage):
    """T-VEH-03"""
    assert owner.try_add("vehicles", year=year, mileage=mileage).status_code == 201


@pytest.mark.parametrize(
    "field, value",
    [
        ("make", ""),
        ("make", "m" * 41),
        ("model", " "),
        ("year", 1949),
        ("year", next_year + 1),
        ("year", "abcd"),
        ("plate", ""),
        ("plate", "P" * 13),
        ("mileage", -1),
        ("mileage", 2_000_001),
        ("mileage", None),
        ("fuel", "Water"),
        ("ownership", "Stolen"),
        ("chassis", "ABC12"),
        ("chassis", "ABC 123456"),
    ],
)
def test_rejects(owner, field, value):
    """T-VEH-04"""
    reply = owner.try_add("vehicles", **{field: value})
    assert reply.status_code == 400
    assert field in reply.json()
    assert not Vehicle.objects.exists()


def test_plate_is_unique_for_one_owner_only(owner, car, open_account):
    """T-VEH-05"""
    assert "plate" in owner.try_add("vehicles", plate="lea 4271").json()
    assert open_account("other@example.com").try_add("vehicles").status_code == 201


def test_cars_cannot_be_deleted(owner, car):
    """T-VEH-06"""
    assert owner.call("delete", f"personal/vehicles/{car['id']}/").status_code == 405
