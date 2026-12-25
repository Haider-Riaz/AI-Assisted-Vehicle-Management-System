"""Stock and import cost tests (FR6, FR8, UC3, UC4)."""

import io
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from PIL import Image

from apps.documents.models import StoredFile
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


def photo():
    """Return a small picture."""
    result = io.BytesIO()
    Image.new("RGB", (20, 20)).save(result, "JPEG")
    return result.getvalue()


def calculate(dealer, car, **changes):
    """Send import costs."""
    return dealer.call("post", f"dealer/inventory/{car['id']}/import-costs/", {**costs, **changes})


# stock
def test_new_dealership_is_empty(dealer):
    """T-INV-01"""
    records = dealer.records()
    assert records.pop("position") == {"receivable": 0, "payable": 0, "stock": 0}
    assert not any(records.values())


def test_add_edit_and_number(dealer, stock):
    """T-INV-02"""
    assert (stock["code"], stock["landed"], stock["profit"]) == ("S-001", 4000000, 600000)
    second = dealer.add("inventory", chassis="second-01")
    assert (second["code"], second["chassis"]) == ("S-002", "SECOND-01")
    edited = dealer.edit("inventory", stock["id"], status="Reserved", asking="4700000").json()
    assert (edited["status"], edited["profit"]) == ("Reserved", 700000)
    dealer.call("delete", f"dealer/inventory/{second['id']}/")
    assert dealer.add("inventory", chassis="third-001")["code"] == "S-003"


@pytest.mark.parametrize(
    "field, value",
    [
        ("make", ""),
        ("year", 1949),
        ("chassis", "ABC12"),
        ("chassis", "ABC 12345"),
        ("imported", None),
        ("status", "Sold"),
        ("status", "Lost"),
        ("supplier", ""),
        ("acquired", str(today + timedelta(days=1))),
        ("purchase", "0"),
        ("purchase", ""),
        ("purchase", "1000000000.01"),
        ("asking", "-1"),
        ("supplier_owed", "-1"),
    ],
)
def test_rejects(dealer, field, value):
    """T-INV-03"""
    reply = dealer.try_add("inventory", **{field: value})
    assert reply.status_code == 400
    assert field in reply.json()
    assert not StockCar.objects.exists()


def test_missing_origin(dealer):
    """T-INV-04"""
    details = {name: value for name, value in dealer.samples["inventory"].items()}
    details.pop("imported")
    assert "imported" in dealer.call("post", "dealer/inventory/", details).json()


def test_duplicate_chassis(dealer, stock, open_account):
    """T-INV-05"""
    reply = dealer.try_add("inventory", chassis="nhp10-1001")
    assert reply.json() == {"chassis": ["Already in stock as S-001"]}
    assert open_account("two@example.com", "Dealership").try_add("inventory").status_code == 201


def test_photos(dealer, stock):
    """T-INV-06"""
    path = f"dealer/inventory/{stock['id']}/photos/"
    file = dealer.upload(photo(), "front.jpg").json()["id"]
    assert dealer.call("post", path, {"file": file}).json()["photos"][0]["name"] == "front.jpg"
    assert dealer.call("post", path, {"file": file}).status_code == 400
    document = dealer.upload().json()["id"]
    assert dealer.call("post", path, {"file": document}).status_code == 400
    assert dealer.call("delete", f"{path}{file}/").status_code == 204
    assert not dealer.records()["stock"][0]["photos"]


def test_delete_only_without_history(dealer, stock):
    """T-INV-07"""
    file = dealer.upload(photo(), "front.jpg").json()["id"]
    dealer.call("post", f"dealer/inventory/{stock['id']}/photos/", {"file": file})
    bill = dealer.add("expenses", car=stock["id"])
    path = f"dealer/inventory/{stock['id']}/"
    assert dealer.call("delete", path).status_code == 400
    assert StoredFile.objects.exists()
    dealer.call("delete", f"dealer/expenses/{bill['id']}/")
    assert dealer.call("delete", path).status_code == 204
    assert not StoredFile.objects.exists()


def test_private_to_one_dealership(dealer, stock, open_account):
    """T-INV-08"""
    path = f"dealer/inventory/{stock['id']}/"
    other = open_account("two@example.com", "Dealership")
    assert other.records()["stock"] == []
    for method, address in [
        ("get", path),
        ("patch", path),
        ("delete", path),
        ("post", f"{path}import-costs/"),
        ("post", f"{path}photos/"),
    ]:
        assert other.call(method, address, {} if method != "get" else None).status_code == 404
    assert open_account().call("get", "dealer/inventory/").status_code == 403
    assert dealer.records()["stock"] == [stock]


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


def test_landed_cost_is_the_sum_of_its_parts(dealer):
    """T-IMP-02"""
    car = calculate(dealer, dealer.add("inventory", imported=True)).json()
    assert car["costs"] == {
        "purchase": 3022500,
        "freight": 360000,
        "duty": 1850000,
        "taxes": 980000.5,
    }
    assert car["landed"] == 6212500.5
    assert car["profit"] == 4600000 - 6212500.5
    assert car["foreign"] == {"amount": 1550000, "currency": "JPY", "rate": 1.95}
    assert (car["rate_source"], car["rate_date"]) == ("Customs notice 12", "2026-01-01")


def test_new_costs_replace_old_ones(dealer):
    """T-IMP-03"""
    car = dealer.add("inventory", imported=True)
    calculate(dealer, car)
    after = calculate(dealer, car, charges={}, currency="PKR", price="100", rate="9").json()
    assert after["costs"] == {"purchase": 100}


@pytest.mark.parametrize(
    "changes, field",
    [
        ({"price": "0"}, "price"),
        ({"price": "-5"}, "price"),
        ({"price": "10000000000", "rate": "2"}, "price"),
        ({"rate": "0"}, "rate"),
        ({"rate": "1.23456"}, "rate"),
        ({"currency": "XXX"}, "currency"),
        ({"charges": {"duty": "-1"}}, "charges"),
        ({"charges": {"bribe": "5"}}, "charges"),
        ({"rate_source": ""}, "rate_source"),
        ({"rate_date": None}, "rate_date"),
        ({"rate_date": str(today + timedelta(days=1))}, "rate_date"),
    ],
)
def test_import_cost_rejects(dealer, changes, field):
    """T-IMP-04"""
    car = dealer.add("inventory", imported=True)
    reply = calculate(dealer, car, **changes)
    assert reply.status_code == 400
    assert field in reply.json()
    assert dealer.records()["stock"] == [car]


def test_local_car_has_no_import_costs(dealer, stock):
    """T-IMP-05"""
    assert calculate(dealer, stock).status_code == 400


def test_rates_entered_by_hand_need_no_date(dealer):
    """T-IMP-06"""
    car = dealer.add("inventory", imported=True)
    reply = calculate(dealer, car, rate_source="Entered by hand", rate_date=None)
    assert reply.status_code == 200


def test_changing_origin_clears_import_costs(dealer):
    """T-IMP-07"""
    car = dealer.add("inventory", imported=True)
    calculate(dealer, car)
    after = dealer.edit("inventory", car["id"], imported=False).json()
    assert (after["costs"], after["foreign"]) == ({"purchase": 3022500}, None)


def test_formula_adds_every_part(dealer):
    """T-IMP-08"""
    car = dealer.add("inventory", imported=True)
    calculate(dealer, car)
    saved = StockCar.objects.get()
    assert saved.landed == Decimal("6212500.50")
    assert sorted(saved.costs) == ["duty", "freight", "purchase", "taxes"]


def test_price_in_pkr_is_not_converted(dealer):
    """T-IMP-09"""
    car = dealer.add("inventory", imported=True)
    after = calculate(dealer, car, currency="PKR", price="2500000", rate="9", charges={}).json()
    assert (after["foreign"]["rate"], after["landed"]) == (1, 2500000)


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
