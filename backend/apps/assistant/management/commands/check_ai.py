"""Checks that the Gemini key works."""

from django.conf import settings
from django.core.management.base import BaseCommand

from apps.assistant import gemini


class Command(BaseCommand):
    """Makes one small request and never shows the key."""

    help = __doc__

    def step(self, name, work):
        """Run one check and print the result."""
        try:
            self.stdout.write(f"OK    {name}: {work()}")
        except gemini.AiError as error:
            self.stdout.write(f"FAIL  {name}: {error.detail} ({error.reason or 'service'})")

    def handle(self, **options):
        """Check the key."""
        self.stdout.write(f"Model: {settings.GEMINI_MODEL}")
        schema = {"type": "object", "properties": {"answer": {"type": "string"}}}
        question = "What is 2 + 2? Put the number in answer."
        self.step("question", lambda: gemini.ask("Answer briefly.", question, schema)[0])
