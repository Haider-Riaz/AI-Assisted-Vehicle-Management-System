"""Replaces all records with those of a backup."""

from django.core.management.base import BaseCommand, CommandError

from apps.shared.backups import BackupError, restore_backup


class Command(BaseCommand):
    """Usage: python manage.py restore 2026-12-24_03-00-00"""

    help = __doc__

    def add_arguments(self, parser):
        """Ask which backup."""
        parser.add_argument("name")
        parser.add_argument("--yes", action="store_true", help="do not ask first")

    def handle(self, name, yes, **options):
        """Ask, then restore."""
        if not yes:
            self.stdout.write("Everything saved after this backup will be lost.")
            if input("Type restore to go on: ").strip() != "restore":
                raise CommandError("Nothing was changed")
        try:
            restore_backup(name)
        except BackupError as error:
            raise CommandError(str(error)) from error
        self.stdout.write(f"Restored {name}")
