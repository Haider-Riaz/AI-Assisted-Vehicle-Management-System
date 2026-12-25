"""Expense tests (FR3, FR4, UC1)."""

from datetime import timedelta

import pytest
from django.db import OperationalError
from django.utils import timezone

from apps.documents.models import StoredFile
from apps.expenses.models import Bill, Expense

today = timezone.localdate()


def test_log_edit_delete(owner, car):
    """T-EXP-01"""
    row = owner.add("expenses", car=car["id"], amount="6500.50")
    assert row["amount"] == 6500.5
    assert owner.edit("expenses", row["id"], amount="7000").json()["amount"] == 7000
    assert owner.call("delete", f"personal/expenses/{row['id']}/").status_code == 204
    assert not Expense.objects.exists()


@pytest.mark.parametrize(
    "amount, code",
    [
        ("0.01", 201),
        ("5000", 201),
        ("10000000", 201),
        ("0", 400),
        ("-1", 400),
        ("10000000.01", 400),
        ("1.234", 400),
        ("", 400),
        ("abc", 400),
        ("NaN", 400),
        ("Infinity", 400),
    ],
)
def test_amount_partitions(owner, car, amount, code):
    """T-EXP-02"""
    assert owner.try_add("expenses", car=car["id"], amount=amount).status_code == code


@pytest.mark.parametrize(
    "date, code",
    [
        (today, 201),
        (today + timedelta(days=1), 400),
        ("1950-01-01", 201),
        ("1949-12-31", 400),
        ("2026-02-30", 400),
        ("", 400),
    ],
)
def test_date_partitions(owner, car, date, code):
    """T-EXP-03"""
    assert owner.try_add("expenses", car=car["id"], date=str(date)).status_code == code


@pytest.mark.parametrize(
    "field, value",
    [("note", ""), ("note", "n" * 121), ("category", "Food"), ("car", None), ("car", "x")],
)
def test_rejects(owner, car, field, value):
    """T-EXP-04"""
    reply = owner.try_add("expenses", **{"car": car["id"], field: value})
    assert reply.status_code == 400
    assert field in reply.json()


def test_totals_match_the_stored_expenses(owner, car):
    """T-EXP-05"""
    second = owner.add("vehicles", plate="AHK 883")
    for amount in ("0.10", "0.20", "100"):
        owner.add("expenses", car=car["id"], amount=amount)
    owner.add("expenses", car=car["id"], category="Repair", amount="900")
    owner.add("expenses", car=second["id"], amount="50")
    owner.add("expenses", car=car["id"], amount="70", date="2025-12-31")
    rows = {
        (row["month"], row["car"], row["category"]): (row["amount"], row["count"])
        for row in owner.records()["totals"]
    }
    assert rows == {
        ("2025-12", car["id"], "Fuel"): (70, 1),
        ("2026-01", car["id"], "Fuel"): (100.3, 3),
        ("2026-01", car["id"], "Repair"): (900, 1),
        ("2026-01", second["id"], "Fuel"): (50, 1),
    }


def test_mileage_only_goes_up(owner, car):
    """T-EXP-06"""
    owner.add("expenses", car=car["id"], date=str(today), mileage=82500)
    assert owner.records()["cars"][0]["mileage"] == 82500
    owner.add("expenses", car=car["id"], mileage=50000)
    assert owner.records()["cars"][0]["mileage"] == 82500
    reply = owner.try_add("expenses", car=car["id"], date=str(today), mileage=82499)
    assert reply.json() == {"mileage": ["The last reading was 82,500 km"]}


def test_archived_car_takes_no_new_expenses(owner, car):
    """T-EXP-07"""
    row = owner.add("expenses", car=car["id"])
    owner.edit("vehicles", car["id"], archived=True)
    assert "car" in owner.try_add("expenses", car=car["id"]).json()
    assert owner.edit("expenses", row["id"], note="Corrected").status_code == 200


def test_service_restarts_the_reminder(owner, car):
    """T-EXP-08"""
    owner.add("reminders", car=car["id"], date=str(today), mileage=None, every_months=3)
    row = owner.add("expenses", car=car["id"], category="Service", date=str(today))
    assert row["reset"] == "Oil change"
    assert owner.records()["reminders"][0]["date"] > str(today + timedelta(days=80))


@pytest.mark.parametrize(
    "reminder",
    [
        {"date": str(today + timedelta(days=9)), "mileage": None, "every_months": 3},
        {"every_km": 5000},
        {},
    ],
)
def test_old_service_does_not_move_a_reminder(owner, car, reminder):
    """T-EXP-09"""
    before = owner.add("reminders", car=car["id"], **reminder)
    row = owner.add("expenses", car=car["id"], category="Service", date="2020-01-10")
    assert row["reset"] is None
    assert owner.records()["reminders"] == [before]


def test_receipt_follows_the_expense(owner, car):
    """T-EXP-10"""
    first, second = owner.upload().json()["id"], owner.upload().json()["id"]
    row = owner.add("expenses", car=car["id"], receipt=first)
    assert row["receipt"]["name"] == "policy.pdf"
    owner.edit("expenses", row["id"], receipt=second)
    assert [str(file.pk) for file in StoredFile.objects.all()] == [second]
    owner.call("delete", f"personal/expenses/{row['id']}/")
    assert not StoredFile.objects.exists()


def test_database_failure_saves_nothing(owner, car, monkeypatch):
    """T-EXP-11"""

    def fail(*args):
        raise OperationalError("secret detail")

    monkeypatch.setattr("apps.expenses.serializers.reset_after_service", fail)
    reply = owner.try_add("expenses", car=car["id"], category="Service")
    assert reply.status_code == 503
    assert "secret" not in str(reply.json())
    assert not Expense.objects.exists()


# showroom
def test_showroom_expense(dealer, stock):
    """T-EXP-12"""
    row = dealer.add("expenses", car=stock["id"], amount="20000.50", paid=False)
    assert (row["amount"], row["car"], row["paid"]) == (20000.5, stock["id"], False)
    assert dealer.edit("expenses", row["id"], paid=True).json()["paid"] is True
    assert dealer.call("delete", f"dealer/expenses/{row['id']}/").status_code == 204
    assert dealer.records()["bills"] == []


@pytest.mark.parametrize(
    "field, value",
    [
        ("amount", "0"),
        ("amount", "1000000000.01"),
        ("date", str(today + timedelta(days=1))),
        ("category", "Fuel"),
        ("note", ""),
        ("car", "x"),
    ],
)
def test_showroom_rejects(dealer, field, value):
    """T-EXP-13"""
    reply = dealer.try_add("expenses", **{field: value})
    assert reply.status_code == 400
    assert field in reply.json()
    assert not Bill.objects.exists()


def test_private_to_one_user(owner, car, dealer, stock, open_account):
    """T-EXP-14"""
    expense = owner.add("expenses", car=car["id"])
    bill = dealer.add("expenses", car=stock["id"])
    other = open_account("two@example.com")
    rival = open_account("three@example.com", "Dealership")
    for account, path in [
        (other, f"personal/expenses/{expense['id']}/"),
        (rival, f"dealer/expenses/{bill['id']}/"),
    ]:
        assert account.call("get", path).status_code == 404
        assert account.call("patch", path, {"amount": "1"}).status_code == 404
        assert account.call("delete", path).status_code == 404
    assert "car" in other.try_add("expenses", car=car["id"]).json()
    assert "car" in rival.try_add("expenses", car=stock["id"]).json()
    assert (other.records()["totals"], rival.records()["bills"]) == ([], [])
    assert owner.call("get", "dealer/expenses/").status_code == 403
    assert dealer.call("get", "personal/expenses/").status_code == 403
