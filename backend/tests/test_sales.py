"""Customer, sale and payment tests (FR7, FR9, UC5)."""

from datetime import timedelta

import pytest
from django.db import DatabaseError, connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.sales.models import Customer, Payment, Sale

today = timezone.localdate()


@pytest.fixture
def sale(dealer, stock, buyer):
    """Return a sale with a deposit."""
    return dealer.add("sales", car=stock["id"], customer=buyer["id"], deposit="1000000")


def pay(dealer, sale, amount, date="2026-02-20", method="Cash"):
    """Add a payment."""
    data = {"amount": amount, "date": date, "method": method}
    return dealer.call("post", f"dealer/sales/{sale['id']}/payments/", data)


# sales
def test_sale_updates_everything(dealer, sale, stock):
    """T-SAL-01"""
    assert sale["code"] == "A-001"
    assert (sale["paid"], sale["balance"]) == (1000000, 3500000)
    assert (sale["cost"], sale["profit"]) == (4000000, 500000)
    assert dealer.records()["stock"][0]["status"] == "Sold"


def test_sale_with_a_new_customer(dealer, stock):
    """T-SAL-02"""
    person = {"name": "S. Malik", "phone": "+92 300 1234567"}
    sale = dealer.add("sales", car=stock["id"], new_customer=person)
    assert dealer.records()["customers"][0]["id"] == sale["customer"]


@pytest.mark.parametrize(
    "deposit, code", [("0", 201), ("4500000", 201), ("4500000.01", 400), ("-1", 400)]
)
def test_deposit_boundaries(dealer, stock, buyer, deposit, code):
    """T-SAL-03"""
    data = {"car": stock["id"], "customer": buyer["id"], "deposit": deposit}
    assert dealer.try_add("sales", **data).status_code == code


@pytest.mark.parametrize(
    "date, code",
    [
        ("2026-01-05", 201),
        ("2026-01-04", 400),
        (str(today), 201),
        (str(today + timedelta(days=1)), 400),
    ],
)
def test_sale_date_boundaries(dealer, stock, buyer, date, code):
    """T-SAL-04"""
    data = {"car": stock["id"], "customer": buyer["id"], "date": date}
    assert dealer.try_add("sales", **data).status_code == code


@pytest.mark.parametrize(
    "data, field",
    [
        ({"price": "0"}, "price"),
        ({"car": None}, "car"),
        ({"customer": None}, "customer"),
        ({"method": "Shells"}, "method"),
        ({"new_customer": {"name": "", "phone": "0300 1234567"}}, "name"),
        ({"new_customer": {"name": "A", "phone": "123"}}, "phone"),
        ({"new_customer": {"name": "A", "phone": "0300 1234567", "email": "x"}}, "email"),
        ({"new_customer": "text"}, "new_customer"),
    ],
)
def test_rejects(dealer, stock, buyer, data, field):
    """T-SAL-05"""
    reply = dealer.try_add("sales", **{"car": stock["id"], "customer": buyer["id"], **data})
    assert reply.status_code == 400
    assert field in reply.json()
    assert not Sale.objects.exists()
    assert Customer.objects.count() == 1


@pytest.mark.parametrize("status", ["In transit", "In stock", "Reserved"])
def test_only_cars_on_the_floor_can_be_sold(dealer, buyer, status):
    """T-SAL-06"""
    car = dealer.add("inventory", status=status)
    code = dealer.try_add("sales", car=car["id"], customer=buyer["id"]).status_code
    assert code == (400 if status == "In transit" else 201)


def test_car_is_sold_once(dealer, sale, stock, buyer):
    """T-SAL-07"""
    reply = dealer.try_add("sales", car=stock["id"], customer=buyer["id"])
    assert reply.json() == {"car": ["This car is already sold"]}


def test_failure_rolls_everything_back(dealer, stock, monkeypatch):
    """T-SAL-08"""

    def fail(**values):
        raise DatabaseError("secret detail")

    monkeypatch.setattr(Payment.objects, "create", fail)
    person = {"name": "S. Malik", "phone": "0300 1234567"}
    reply = dealer.try_add("sales", car=stock["id"], new_customer=person, deposit="5")
    assert reply.status_code == 503
    assert not Sale.objects.exists()
    assert not Customer.objects.exists()
    assert dealer.records()["stock"][0]["status"] == "In stock"


def test_cancel_returns_the_car(dealer, sale, stock, buyer):
    """T-SAL-09"""
    assert dealer.call("delete", f"dealer/sales/{sale['id']}/").status_code == 204
    assert not Payment.objects.exists()
    assert dealer.records()["stock"][0]["status"] == "In stock"
    again = dealer.add("sales", car=stock["id"], customer=buyer["id"])
    assert again["code"] == "A-002"


def test_sold_car_can_be_corrected_but_not_moved(dealer, sale, stock):
    """T-SAL-10"""
    assert dealer.edit("inventory", stock["id"], status="In stock").status_code == 400
    assert dealer.edit("inventory", stock["id"], acquired="2026-02-11").status_code == 400
    assert dealer.edit("inventory", stock["id"], purchase="4100000").status_code == 200
    assert dealer.records()["sales"][0]["profit"] == 400000


def test_profit_counts_expenses_on_the_car(dealer, sale, stock):
    """T-SAL-11"""
    dealer.add("expenses", car=stock["id"], amount="600000", category="Repairs")
    dealer.add("expenses", amount="99")
    (row,) = dealer.records()["sales"]
    assert (row["linked"], row["profit"]) == (600000, -100000)


# payments
def test_payments_up_to_the_balance(dealer, sale):
    """T-PAY-01"""
    assert pay(dealer, sale, "3500000.01").json() == {
        "amount": ["Only PKR 3,500,000 is left to pay"]
    }
    assert pay(dealer, sale, "1500000").json()["balance"] == 2000000
    assert pay(dealer, sale, "2000000").json()["balance"] == 0
    assert pay(dealer, sale, "0.01").status_code == 400


@pytest.mark.parametrize(
    "data, field",
    [
        ({"amount": "0"}, "amount"),
        ({"amount": "5", "date": "2026-02-09"}, "date"),
        ({"amount": "5", "date": str(today + timedelta(days=1))}, "date"),
        ({"amount": "5", "method": "Gold"}, "method"),
    ],
)
def test_payment_rejects(dealer, sale, data, field):
    """T-PAY-02"""
    reply = pay(dealer, sale, **data)
    assert reply.status_code == 400
    assert field in reply.json()


def test_wrong_payment_can_be_removed(dealer, sale):
    """T-PAY-03"""
    payment = sale["payments"][0]["id"]
    assert (
        dealer.call("delete", f"dealer/sales/{sale['id']}/payments/{payment}/").status_code == 204
    )
    assert dealer.records()["sales"][0]["balance"] == 4500000


# customers
def test_customer_delete_only_without_sales(dealer, sale, buyer):
    """T-CUS-01"""
    path = f"dealer/customers/{buyer['id']}/"
    assert dealer.call("delete", path).status_code == 400
    dealer.call("delete", f"dealer/sales/{sale['id']}/")
    assert dealer.call("delete", path).status_code == 204


@pytest.mark.parametrize(
    "phone, code",
    [
        ("0300123456", 201),
        ("030012345", 400),
        ("+923001234567890", 201),
        ("abcdefghij", 400),
        ("٠٣٠٠١٢٣٤٥٦", 400),
        ("", 400),
    ],
)
def test_phone_partitions(dealer, phone, code):
    """T-CUS-02"""
    assert dealer.try_add("customers", phone=phone).status_code == code


def test_queries_do_not_grow_with_the_records(dealer):
    """T-RPT-05"""

    def count():
        with CaptureQueriesContext(
            connection,
        ) as queries:
            dealer.records()
        return len(queries)

    def sell(number):
        car = dealer.add("inventory", chassis=f"CHASSIS-{number}")["id"]
        dealer.add("expenses", car=car)
        person = {"name": "A", "phone": "0300 1234567"}
        dealer.add("sales", car=car, new_customer=person, deposit="5")

    sell(1)
    few = count()
    for number in range(2, 6):
        sell(number)
    assert count() == few
