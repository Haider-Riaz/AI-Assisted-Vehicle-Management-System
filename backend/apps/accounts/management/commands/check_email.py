"""Sends one test email and explains the result."""

from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    """Usage: python manage.py check_email you@example.com"""

    help = __doc__

    def add_arguments(self, parser):
        """Ask for the address."""
        parser.add_argument("address")

    def handle(self, address, **options):
        """Send the email without ever showing a key."""
        way = settings.EMAIL_BACKEND.rsplit(".", 1)[-1]
        self.stdout.write(f"Way: {way}\nFrom: {settings.DEFAULT_FROM_EMAIL}\nTo: {address}")
        try:
            send_mail("Test from apexfleet.ai", "Email works.", None, [address])
        except OSError as error:
            self.stdout.write(f"FAIL  {error}")
        else:
            self.stdout.write("OK    Accepted. Look in the inbox and the spam folder")
