"""Sends reminders and tidies up. Safe to run as often as you like."""

from datetime import timedelta

from axes.models import AccessAttempt, AccessFailureLog, AccessLog
from django.conf import settings
from django.core.management import CommandError, call_command
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import LoginSession
from apps.reminders.alerts import send_alerts
from apps.shared.backups import is_due

keep_days = 30


class Command(BaseCommand):
    """Run once an hour, so a failed email is tried again the same day."""

    help = __doc__

    def handle(self, **options):
        """Run every job and print what happened."""
        result = send_alerts()
        self.stdout.write(
            f"{result['new']} new alerts, {result['sent']} emails sent, {result['failed']} failed"
        )
        call_command("clean_files", stdout=self.stdout)

        # old sign-in records
        old = timezone.now() - timedelta(days=keep_days)
        LoginSession.objects.filter(expires_at__lt=old).delete()
        for model in (AccessAttempt, AccessFailureLog, AccessLog):
            model.objects.filter(attempt_time__lt=old).delete()
        call_command("clearsessions")
        self.stdout.write("Old sign-in records removed")

        if settings.BACKUP_DAILY and is_due():
            try:
                call_command("backup", stdout=self.stdout)
            except CommandError as error:
                self.stderr.write(f"Backup failed: {error}")
