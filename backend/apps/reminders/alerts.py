"""Finds due reminders and tells their owners (UC2)."""

import logging

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from apps.accounts.models import User

from .models import Alert, Reminder

log = logging.getLogger("security")


def make_alerts(today):
    """Create the alerts that are missing and return how many are new."""
    rows = Reminder.objects.filter(done_on=None, car__archived=False, owner__is_active=True)
    alerts = []
    for reminder in rows.select_related("car").iterator():
        if stage := reminder.stage(today):
            details = {"owner_id": reminder.owner_id, "stage": stage, "due": reminder.due_point}
            alerts.append(Alert(reminder=reminder, **details))
    before = Alert.objects.count()
    Alert.objects.bulk_create(alerts, ignore_conflicts=True, batch_size=500)
    return Alert.objects.count() - before


def open_alerts(owner):
    """Return the unread alerts that still matter."""
    rows = Alert.objects.filter(owner=owner, seen_at=None).select_related("reminder__car")
    return [alert for alert in rows if alert.is_current]


def write_email(alerts, today):
    """Put all alerts of one person in one email."""
    lines = [
        f"{row.reminder.title}, {row.reminder.car}: {row.reminder.describe(today)}"
        for row in alerts
    ]
    subject = lines[0] if len(lines) == 1 else f"{len(lines)} reminders for your cars"
    body = "\n".join(
        [
            *lines,
            "",
            f"See or change them: {settings.FRONTEND_URL}/personal/reminders",
            "",
            'To stop these emails, edit a reminder and untick "Email me as well".',
        ]
    )
    return " ".join(subject.split())[:150], body


def email_owner(user, today):
    """Send one person's waiting alerts. Return True, False or None for nothing to send."""
    with transaction.atomic():
        # a second job running at the same time skips these rows
        rows = Alert.objects.select_for_update(skip_locked=True, of=("self",)).filter(
            owner=user, emailed_at=None, reminder__email=True, attempts__lt=Alert.most_attempts
        )
        alerts = [alert for alert in rows.select_related("reminder__car") if alert.is_current]
        if not alerts:
            return None
        chosen = Alert.objects.filter(pk__in=[alert.pk for alert in alerts])
        try:
            send_mail(*write_email(alerts, today), None, [user.email])
        except OSError as error:
            chosen.update(attempts=F("attempts") + 1)
            log.warning("reminder email to user %s failed: %s", user.pk, type(error).__name__)
            return False
        chosen.update(attempts=F("attempts") + 1, emailed_at=timezone.now())
        return True


def send_alerts():
    """Do the whole job once. Running it again never repeats an email."""
    today = timezone.localdate()
    result = {"new": make_alerts(today), "sent": 0, "failed": 0}
    waiting = Alert.objects.filter(emailed_at=None, attempts__lt=Alert.most_attempts)
    owners = User.objects.filter(
        is_active=True, is_verified=True, pk__in=waiting.values("owner").distinct()
    )
    for user in owners:
        done = email_owner(user, today)
        if done is not None:
            result["sent" if done else "failed"] += 1
    return result
