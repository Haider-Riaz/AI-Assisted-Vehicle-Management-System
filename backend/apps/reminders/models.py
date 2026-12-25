"""Service and renewal reminders."""

import calendar
import datetime

from django.db import models
from django.utils import timezone

from apps.shared.models import OwnedModel
from apps.vehicles.models import Vehicle

near_km = 500


def add_months(date, months):
    """Move a date by whole months, staying inside the month."""
    index = date.year * 12 + date.month - 1 + months
    year, month = divmod(index, 12)
    day = min(date.day, calendar.monthrange(year, month + 1)[1])
    return datetime.date(year, month + 1, day)


class Reminder(OwnedModel):
    """Something due on a date, at a mileage, or both."""

    title = models.CharField(max_length=80)
    car = models.ForeignKey(Vehicle, on_delete=models.RESTRICT, related_name="reminders")
    type = models.CharField(max_length=20)
    date = models.DateField(null=True, blank=True)
    mileage = models.PositiveIntegerField(null=True, blank=True)
    every_months = models.PositiveSmallIntegerField(default=0)
    every_km = models.PositiveIntegerField(default=0)
    lead_days = models.PositiveSmallIntegerField(default=14)
    email = models.BooleanField(default=True)
    done_on = models.DateField(null=True, blank=True)
    previous = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["date", "created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(date__isnull=False) | models.Q(mileage__isnull=False),
                name="reminder_has_trigger",
            )
        ]

    def __str__(self):
        return self.title

    @property
    def due_point(self):
        """Return the due date and mileage as one text."""
        return f"{self.date or ''}|{self.mileage or ''}"

    def stage(self, today):
        """Tell whether the reminder is overdue, close or neither."""
        days = (self.date - today).days if self.date else None
        left = self.mileage - self.car.mileage if self.mileage else None
        if (days is not None and days < 0) or (left is not None and left < 0):
            return "late"
        if (days is not None and days <= self.lead_days) or (left is not None and left <= near_km):
            return "soon"
        return None

    def describe(self, today):
        """Say in words how far away the reminder is."""
        parts = []
        if self.date:
            days = (self.date - today).days
            many = "day" if abs(days) == 1 else "days"
            if days < 0:
                parts.append(f"{-days} {many} overdue")
            else:
                parts.append(f"due in {days} {many}" if days else "due today")
        if self.mileage:
            left = self.mileage - self.car.mileage
            parts.append(f"{-left:,} km overdue" if left < 0 else f"{left:,} km left")
        return ", or ".join(parts)

    def remember(self):
        """Keep the due values, so that the last step can be undone."""
        self.previous = {
            "date": self.date and self.date.isoformat(),
            "mileage": self.mileage,
            "done_on": self.done_on and self.done_on.isoformat(),
        }

    def finish(self, date, reading):
        """Mark as done, or move a repeating reminder to its next due point."""
        self.remember()
        if self.every_months or self.every_km:
            self.date = add_months(date, self.every_months) if self.every_months else None
            self.mileage = reading + self.every_km if self.every_km else None
        else:
            self.done_on = date
        self.save()

    def snooze(self, days):
        """Move the date forward, counted from today when it is overdue."""
        self.remember()
        self.date = max(self.date, timezone.localdate()) + datetime.timedelta(days=days)
        self.save()

    def undo(self):
        """Return to the values before the last step."""
        for name in ("date", "done_on"):
            value = self.previous[name]
            setattr(self, name, value and datetime.date.fromisoformat(value))
        self.mileage = self.previous["mileage"]
        self.previous = None
        self.save()


def reset_after_service(car, date):
    """Restart the car's next service reminder after a service.

    Old services that are typed in later must not pull a reminder back,
    so nothing happens unless the new due point is later.
    """
    reminder = (
        Reminder.objects.select_for_update()
        .filter(car=car, type="Service", done_on=None)
        .order_by(models.F("date").asc(nulls_last=True), "mileage")
        .first()
    )
    if not reminder:
        return None
    if reminder.every_months:
        newer = not reminder.date or add_months(date, reminder.every_months) > reminder.date
    elif reminder.every_km:
        newer = not reminder.mileage or car.mileage + reminder.every_km > reminder.mileage
        newer = newer and date >= timezone.localdate() - datetime.timedelta(days=30)
    else:
        newer = date >= timezone.localdate(reminder.created_at)
    if not newer:
        return None
    reminder.finish(date, car.mileage)
    return reminder


class Alert(OwnedModel):
    """A notice that a reminder is close or overdue.

    One is made for each stage of each due point, so nobody is told twice.
    It is shown in the app, and by email when the reminder asks for that.
    """

    soon, late = "soon", "late"
    most_attempts = 5

    reminder = models.ForeignKey(Reminder, on_delete=models.CASCADE, related_name="alerts")
    stage = models.CharField(max_length=4)
    due = models.CharField(max_length=30)
    attempts = models.PositiveSmallIntegerField(default=0)
    emailed_at = models.DateTimeField(null=True, blank=True)
    seen_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["reminder", "stage", "due"], name="one_alert_a_stage")
        ]

    @property
    def is_current(self):
        """Tell whether the reminder still waits at the same due point."""
        reminder = self.reminder
        return (
            not reminder.done_on
            and not reminder.car.archived
            and self.due == reminder.due_point
            and reminder.stage(timezone.localdate()) == self.stage
        )

    @property
    def email_state(self):
        """Describe the email in one word."""
        if self.emailed_at:
            return "sent"
        if not self.reminder.email:
            return "off"
        if self.attempts >= self.most_attempts:
            return "failed"
        return "retrying" if self.attempts else "waiting"
