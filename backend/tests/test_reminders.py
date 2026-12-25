"""Reminder tests (FR5, UC2)."""

from datetime import date, timedelta

import pytest
from django.utils import timezone

from apps.reminders.models import add_months

today = timezone.localdate()
soon = str(today + timedelta(days=10))


def act(owner, row, step):
    """Run done, snooze or undo."""
    return owner.call("post", f"personal/reminders/{row['id']}/{step}/")


@pytest.mark.parametrize(
    "start, months, end",
    [
        (date(2026, 1, 31), 1, date(2026, 2, 28)),
        (date(2027, 11, 30), 3, date(2028, 2, 29)),
        (date(2026, 12, 15), 1, date(2027, 1, 15)),
        (date(2026, 6, 1), 60, date(2031, 6, 1)),
    ],
)
def test_add_months(start, months, end):
    """T-REM-01"""
    assert add_months(start, months) == end


@pytest.mark.parametrize(
    "data, field",
    [
        ({"mileage": None}, "date"),
        ({"date": str(today - timedelta(days=1))}, "date"),
        ({"mileage": 82000}, "mileage"),
        ({"title": ""}, "title"),
        ({"title": "t" * 81}, "title"),
        ({"type": "Party"}, "type"),
        ({"every_months": 61}, "every_months"),
        ({"every_km": -1}, "every_km"),
        ({"lead_days": 91}, "lead_days"),
    ],
)
def test_rejects(owner, car, data, field):
    """T-REM-02"""
    reply = owner.try_add("reminders", **{"car": car["id"], **data})
    assert reply.status_code == 400
    assert field in reply.json()


@pytest.mark.parametrize("data", [{"date": str(today)}, {"mileage": 82001}, {"lead_days": 90}])
def test_limits_accepted(owner, car, data):
    """T-REM-03"""
    assert owner.try_add("reminders", **{"car": car["id"], **data}).status_code == 201


def test_one_time_reminder_done_and_undone(owner, car):
    """T-REM-04"""
    row = owner.add("reminders", car=car["id"], date=soon)
    assert act(owner, row, "done").json()["done_on"] == str(today)
    assert act(owner, row, "done").status_code == 400
    assert act(owner, row, "snooze").status_code == 400
    assert act(owner, row, "undo").json() == row
    assert act(owner, row, "undo").status_code == 400


def test_repeating_reminder_moves_on(owner, car):
    """T-REM-05"""
    row = owner.add("reminders", car=car["id"], date=soon, every_months=6, every_km=5000)
    after = act(owner, row, "done").json()
    assert after["done_on"] is None
    assert after["date"] == str(add_months(today, 6))
    assert after["mileage"] == 87000


def test_snooze(owner, car):
    """T-REM-06"""
    row = owner.add("reminders", car=car["id"], date=soon)
    assert act(owner, row, "snooze").json()["date"] == str(today + timedelta(days=17))
    by_mileage = owner.add("reminders", car=car["id"])
    assert act(owner, by_mileage, "snooze").status_code == 400


def test_snooze_overdue_counts_from_today(owner, car):
    """T-REM-07"""
    from apps.reminders.models import Reminder

    row = owner.add("reminders", car=car["id"], date=soon)
    Reminder.objects.update(date=today - timedelta(days=30))
    assert act(owner, row, "snooze").json()["date"] == str(today + timedelta(days=7))
    Reminder.objects.update(date=today - timedelta(days=30))
    assert owner.edit("reminders", row["id"], title="Still editable").status_code == 200


def test_done_on_cannot_be_typed_in(owner, car):
    """T-REM-08"""
    assert owner.add("reminders", car=car["id"], done_on="2020-01-01")["done_on"] is None
