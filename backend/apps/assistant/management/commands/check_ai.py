"""Checks that the Gemini key and the page reader work."""

from django.conf import settings
from django.core.management.base import BaseCommand

from apps.assistant import gemini
from apps.importcost.rates import exchange_rate, find_rates


class Command(BaseCommand):
    """Makes two small requests and never shows the key."""

    help = __doc__

    def step(self, name, work):
        """Run one check and print the result."""
        try:
            self.stdout.write(f"OK    {name}: {work()}")
        except gemini.AiError as error:
            self.stdout.write(f"FAIL  {name}: {error.detail} ({error.reason or 'service'})")

    def handle(self, **options):
        """Check the key, the exchange rate and the page reader."""
        self.stdout.write(f"Model: {settings.GEMINI_MODEL}")
        schema = {"type": "object", "properties": {"answer": {"type": "string"}}}
        question = "What is 2 + 2? Put the number in answer."
        self.step("question", lambda: gemini.ask("Answer briefly.", question, schema)[0])
        self.step("exchange rate", lambda: exchange_rate("JPY"))
        self.step("import rates", lambda: find_rates(1000, "Petrol", True))
