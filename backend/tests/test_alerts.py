"""Reminder email and alert tests (FR5, UC2)."""

from datetime import date, timedelta

import httpx
import pytest
from django.core import mail
from django.core.management import call_command
from django.utils import timezone

from apps.accounts.brevo import MailError
from apps.reminders.alerts import send_alerts
from apps.reminders.models import Alert, Reminder

today = timezone.localdate()


def day(number):
    """Return a date counted from today."""
    return today + timedelta(days=number)


@pytest.fixture
def due(owner, car):
    """Return a function that sets a reminder, even an overdue one."""

    def make(days=5, **data):
        row = owner.add(
            "reminders", car=car["id"], **{"date": str(day(9)), "mileage": None, **data}
        )
        Reminder.objects.filter(pk=row["id"]).update(date=days if days is None else day(days))
        return row

    return make


@pytest.fixture
def broken_mail(monkeypatch):
    """Make every email fail."""

    def fail(*details, **options):
        raise MailError("secret detail")

    monkeypatch.setattr("apps.reminders.alerts.send_mail", fail)


# when
@pytest.mark.parametrize(
    "days, lead, stage",
    [
        (15, 14, None),
        (14, 14, "soon"),
        (0, 0, "soon"),
        (1, 0, None),
        (-1, 14, "late"),
    ],
)
def test_date_stages(days, lead, stage):
    """T-ALR-01"""
    assert Reminder(date=day(days), lead_days=lead).stage(today) == stage


@pytest.mark.parametrize(
    "due_at, stage", [(82501, None), (82500, "soon"), (82000, "soon"), (81999, "late")]
)
def test_mileage_stages(owner, car, due_at, stage):
    """T-ALR-02"""
    from apps.vehicles.models import Vehicle

    reminder = Reminder(car=Vehicle.objects.get(), mileage=due_at)
    assert reminder.stage(today) == stage


# email
def test_email_is_sent_once(owner, due):
    """T-ALR-03"""
    due(5)
    assert send_alerts() == {"new": 1, "sent": 1, "failed": 0}
    assert send_alerts() == {"new": 0, "sent": 0, "failed": 0}
    (message,) = mail.outbox
    assert message.to == ["owner@example.com"]
    assert message.subject == "Oil change, Honda Civic: due in 5 days"
    assert "/personal/reminders" in message.body
    assert "4271" not in message.body


def test_second_email_when_overdue(owner, due):
    """T-ALR-04"""
    due(1)
    send_alerts()
    Reminder.objects.update(date=day(-1))
    assert send_alerts()["sent"] == 1
    assert "1 day overdue" in mail.outbox[1].subject


def test_one_email_for_several_reminders(owner, due):
    """T-ALR-05"""
    due(5)
    due(3, title="Token\ttax")
    send_alerts()
    (message,) = mail.outbox
    assert message.subject == "2 reminders for your cars"
    assert message.body.count("due in") == 2


@pytest.mark.parametrize("case", ["far away", "done", "archived", "email off", "disabled user"])
def test_no_email(owner, car, due, case):
    """T-ALR-06"""
    row = due(60 if case == "far away" else 5, email=case != "email off")
    if case == "done":
        owner.call("post", f"personal/reminders/{row['id']}/done/")
    if case == "archived":
        owner.edit("vehicles", car["id"], archived=True)
    if case == "disabled user":
        owner.user.is_active = False
        owner.user.save()
    send_alerts()
    assert not mail.outbox


def test_snooze_starts_again(owner, due):
    """T-ALR-07"""
    row = due(5)
    send_alerts()
    owner.call("post", f"personal/reminders/{row['id']}/snooze/")
    assert owner.records()["alerts"] == []
    Reminder.objects.update(date=day(6))
    assert send_alerts()["sent"] == 1


def test_each_owner_gets_only_their_own(owner, due, open_account):
    """T-ALR-08"""
    due(5)
    other = open_account("other@example.com")
    car = other.add("vehicles")["id"]
    other.add("reminders", car=car, title="Private thing", date=str(day(2)), mileage=None)
    send_alerts()
    texts = {message.to[0]: message.subject for message in mail.outbox}
    assert "Private thing" in texts["other@example.com"]
    assert "Private thing" not in texts["owner@example.com"]
    assert [row["title"] for row in owner.records()["alerts"]] == ["Oil change"]


# failure
def test_failed_email_shows_in_the_app_and_is_tried_again(owner, due, broken_mail, monkeypatch):
    """T-ALR-09"""
    due(5)
    assert send_alerts()["failed"] == 1
    (alert,) = owner.records()["alerts"]
    assert (alert["text"], alert["email_state"]) == ("due in 5 days", "retrying")
    monkeypatch.undo()
    assert send_alerts()["sent"] == 1
    assert owner.records()["alerts"][0]["email_state"] == "sent"


def test_stops_after_five_attempts(owner, due, broken_mail):
    """T-ALR-10"""
    due(5)
    assert [send_alerts()["failed"] for _ in range(6)] == [1, 1, 1, 1, 1, 0]
    assert owner.records()["alerts"][0]["email_state"] == "failed"


def test_one_failure_does_not_stop_the_others(owner, due, open_account, monkeypatch):
    """T-ALR-11"""
    from apps.reminders import alerts

    due(5)
    other = open_account("other@example.com")
    other.add("reminders", car=other.add("vehicles")["id"], date=str(day(2)), mileage=None)
    real = alerts.send_mail

    def sometimes(subject, body, sender, to):
        if to == ["owner@example.com"]:
            raise MailError("no")
        return real(subject, body, sender, to)

    monkeypatch.setattr(alerts, "send_mail", sometimes)
    assert send_alerts() == {"new": 2, "sent": 1, "failed": 1}


def test_read_alerts_disappear(owner, due, open_account):
    """T-ALR-12"""
    due(5)
    send_alerts()
    open_account("other@example.com").call("post", "personal/alerts/seen/")
    assert len(owner.records()["alerts"]) == 1
    assert owner.call("post", "personal/alerts/seen/").status_code == 204
    assert owner.records()["alerts"] == []
    assert Alert.objects.count() == 1


def test_daily_job(owner, due, capsys):
    """T-ALR-13"""
    from apps.accounts.models import LoginSession

    due(5)
    old = timezone.now() - timedelta(days=31)
    session = LoginSession.objects.create(user=owner.user, token_id="x", expires_at=old)
    call_command("daily_jobs")
    assert "1 new alerts, 1 emails sent, 0 failed" in capsys.readouterr().out
    assert not LoginSession.objects.filter(pk=session.pk).exists()
    assert owner.records()["cars"]


# brevo
@pytest.fixture
def brevo(settings, monkeypatch):
    """Use the Brevo sender with a stand-in service."""
    settings.EMAIL_BACKEND = "apps.accounts.brevo.BrevoBackend"
    settings.BREVO_API_KEY = "test-key"
    settings.DEFAULT_FROM_EMAIL = "apexfleet.ai <team@example.com>"

    class Service:
        calls = []
        answer = (201, {"messageId": "1"})

    service = Service()
    service.calls = []

    def post(url, json, headers, timeout):
        service.calls.append((url, json, headers))
        if isinstance(service.answer, Exception):
            raise service.answer
        code, body = service.answer
        return httpx.Response(code, json=body)

    monkeypatch.setattr(httpx, "post", post)
    return service


def test_brevo_request(brevo):
    """T-ALR-14"""
    assert mail.send_mail("Hi", "Text", None, ["a@example.com"]) == 1
    url, body, headers = brevo.calls[0]
    assert url.startswith("https://api.brevo.com/")
    assert headers["api-key"] == "test-key"
    assert body == {
        "sender": {"name": "apexfleet.ai", "email": "team@example.com"},
        "to": [{"email": "a@example.com"}],
        "subject": "Hi",
        "textContent": "Text",
    }


@pytest.mark.parametrize(
    "answer, text",
    [
        ((401, {"message": "Key not found"}), "401 Key not found"),
        ((500, []), "500 no explanation given"),
        (httpx.ConnectTimeout("secret"), "no connection (ConnectTimeout)"),
    ],
)
def test_brevo_failures(brevo, capsys, answer, text):
    """T-ALR-15"""
    brevo.answer = answer
    with pytest.raises(MailError, match=text.split(" (")[0]):
        mail.send_mail("Hi", "Text", None, ["a@example.com"])
    assert mail.send_mail("Hi", "Text", None, ["a@example.com"], fail_silently=True) == 0
    call_command("check_email", "a@example.com")
    output = capsys.readouterr().out
    assert f"FAIL  {text}" in output
    assert "test-key" not in output


def test_sign_up_survives_a_brevo_failure(brevo, browser):
    """T-ALR-16"""
    brevo.answer = (401, {"message": "Key not found"})
    details = {"email": "new@example.com", "password": "Karachi-Road-2026"}
    reply = browser.send("signup", {**details, "name": "New", "role": "personal"})
    assert reply.status_code == 202


def test_alert_belongs_to_a_valid_day():
    """T-ALR-17"""
    reminder = Reminder(date=date(2026, 1, 2), mileage=None)
    assert reminder.due_point == "2026-01-02|"
    assert reminder.describe(date(2026, 1, 2)) == "due today"
