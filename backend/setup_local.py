"""Prepare a developer laptop: database, private settings and tables."""

import os
import secrets
import sys
from getpass import getpass
from pathlib import Path

import django
import psycopg
from cryptography.fernet import Fernet
from django.core.management import call_command
from psycopg import sql

folder = Path(__file__).resolve().parent
target = folder / ".env"
name = "apexfleet_app"


def create_database(admin_password, new_password):
    """Create a limited database user and the database it owns."""
    with psycopg.connect(
        host="localhost",
        user="postgres",
        password=admin_password,
        dbname="postgres",
        autocommit=True,
    ) as link:
        user = sql.Identifier(name)
        exists = link.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", [name]).fetchone()
        action = sql.SQL("ALTER" if exists else "CREATE")
        link.execute(
            sql.SQL("{} ROLE {} LOGIN CREATEDB NOSUPERUSER NOCREATEROLE PASSWORD {}").format(
                action, user, sql.Literal(new_password)
            )
        )
        if not link.execute("SELECT 1 FROM pg_database WHERE datname = %s", [name]).fetchone():
            link.execute(sql.SQL("CREATE DATABASE {} OWNER {}").format(user, user))
        link.execute(sql.SQL("REVOKE ALL ON DATABASE {} FROM PUBLIC").format(user))


def write_env(new_password):
    """Save the private settings file."""
    values = {
        "DEBUG": "True",
        "SECRET_KEY": secrets.token_urlsafe(64),
        "DB_PASSWORD": new_password,
        "BACKUP_KEY": Fernet.generate_key().decode(),
    }
    lines = []
    for line in (folder / ".env.example").read_text(encoding="utf-8").splitlines():
        key = line.split("=", 1)[0]
        lines.append(f"{key}={values[key]}" if key in values else line)
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    """Run every step once."""
    if not target.exists():
        print("Type the postgres password you chose when installing PostgreSQL.")
        print("Nothing shows while you type. It is used once and never saved.")
        new_password = secrets.token_urlsafe(32)
        try:
            create_database(getpass("postgres password: "), new_password)
        except psycopg.OperationalError as error:
            sys.exit(f"Could not connect. Check the password and try again.\n{error}")
        write_env(new_password)
        print("Database ready. Private settings saved in .env")

    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    django.setup()
    call_command("migrate")
    call_command("createcachetable")
    print("\nSetup finished. Start the server with: python manage.py runserver")


if __name__ == "__main__":
    main()
