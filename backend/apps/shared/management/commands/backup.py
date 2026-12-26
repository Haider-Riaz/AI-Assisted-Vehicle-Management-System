"""Saves the database and the uploaded files."""

from cryptography.fernet import Fernet
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.shared.backups import BackupError, list_backups, make_backup


class Command(BaseCommand):
    """Usage: python manage.py backup"""

    help = __doc__

    def add_arguments(self, parser):
        """Add the two extra modes."""
        parser.add_argument("--new-key", action="store_true", help="show a new key for .env")
        parser.add_argument("--list", action="store_true", help="show the saved backups")

    def handle(self, new_key, list, **options):
        """Make a backup, or do what was asked instead."""
        if new_key:
            self.stdout.write(f"BACKUP_KEY={Fernet.generate_key().decode()}")
            return
        if list:
            for folder in list_backups():
                self.stdout.write(folder.name)
            return
        try:
            folder = make_backup()
        except BackupError as error:
            raise CommandError(str(error)) from error
        self.stdout.write(f"Backup saved: {folder.name}")
        if not settings.BACKUP_KEY:
            self.stdout.write("It is not encrypted. Set BACKUP_KEY in .env to encrypt backups")
