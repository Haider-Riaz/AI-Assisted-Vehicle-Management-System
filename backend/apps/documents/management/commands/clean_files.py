"""Deletes uploads that were never attached to a record."""

from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.documents.models import StoredFile


class Command(BaseCommand):
    """Run once a day."""

    help = __doc__

    def handle(self, **options):
        """Delete unattached files older than one day."""
        old = StoredFile.objects.filter(created_at__lt=timezone.now() - timedelta(days=1))
        unused = [file for file in old.iterator() if not file.is_attached()]
        for file in unused:
            file.delete()
        self.stdout.write(f"{len(unused)} unused files deleted")
