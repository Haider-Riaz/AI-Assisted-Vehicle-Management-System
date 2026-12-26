"""Start the trial server on http://localhost:8001 with an empty database.

python trial_server.py             for the browser tests
python trial_server.py --users 50  with 50 users and their records, for the speed test
"""

import argparse
import json
import os
import shutil
from datetime import timedelta
from types import SimpleNamespace

os.environ["DJANGO_SETTINGS_MODULE"] = "config.trial"

import django
import psycopg
from django.conf import settings
from psycopg import sql

password = "Karachi-Road-2026"


def empty_database():
    """Create the trial database again. The name is fixed, so real records are safe."""
    place = settings.DATABASES["default"]
    name = sql.Identifier("apexfleet_app_trial")
    with psycopg.connect(
        host=place["HOST"],
        port=place["PORT"],
        user=place["USER"],
        password=place["PASSWORD"],
        dbname="postgres",
        autocommit=True,
    ) as link:
        link.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(name))
        link.execute(sql.SQL("CREATE DATABASE {}").format(name))


class StandIn:
    """Answers like Gemini, without a connection."""

    def __enter__(self):
        return self

    def __exit__(self, *details):
        return None

    @property
    def models(self):
        """Return the part that answers."""
        return self

    def generate_content(self, contents, **options):
        """Name the first customer in the records, or say that there is none."""
        known = "CUSTOMER_1" in contents
        answer = "CUSTOMER_1 is in your records." if known else "I found no customers."
        text = json.dumps({"answer": answer, "sources": ["A-001"], "missing": ""})
        return SimpleNamespace(text=text, candidates=[])


def add_users(count):
    """Give each user two cars and 300 expenses."""
    from django.contrib.auth.hashers import make_password
    from django.contrib.auth.models import Group
    from django.utils import timezone

    from apps.accounts.models import User
    from apps.expenses.models import Expense
    from apps.vehicles.models import Vehicle

    group, today = Group.objects.get(name="Personal owner"), timezone.localdate()
    word = make_password(password)
    for number in range(count):
        user = User.objects.create(
            email=f"load{number}@example.com", name="Load", password=word, is_verified=True
        )
        user.groups.add(group)
        details = {"year": 2020, "mileage": 5, "fuel": "Petrol", "ownership": "Owned"}
        cars = [
            Vehicle.objects.create(owner=user, make="Honda", model="Civic", plate=plate, **details)
            for plate in ("ONE", "TWO")
        ]
        Expense.objects.bulk_create(
            Expense(
                owner=user,
                car=cars[row % 2],
                category=settings.EXPENSE_CATEGORIES[row % 5],
                amount=1000 + row,
                date=today - timedelta(days=row * 2),
                note="Speed test",
            )
            for row in range(300)
        )


def main():
    """Prepare everything, then serve."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--users", type=int, default=0)
    users = parser.parse_args().users

    empty_database()
    shutil.rmtree(settings.EMAIL_FILE_PATH, ignore_errors=True)
    django.setup()

    from django.core.management import call_command
    from waitress import serve

    from apps.assistant import gemini
    from config.wsgi import application

    call_command("migrate", verbosity=0)
    call_command("createcachetable")
    gemini.make_client = StandIn
    if users:
        add_users(users)
    print("Trial server ready on http://localhost:8001", flush=True)
    serve(application, host="127.0.0.1", port=8001, threads=8, ident="")


if __name__ == "__main__":
    main()
