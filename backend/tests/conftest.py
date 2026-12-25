"""Shared test helpers."""

import re

import pytest
from django.core import mail
from rest_framework.test import APIClient

from apps.accounts.models import User

password = "Karachi-Road-2026"


class Browser(APIClient):
    """A test browser that sends the forgery token like the real pages."""

    def __init__(self, **options):
        super().__init__(enforce_csrf_checks=True, **options)
        self.token = self.get("/api/auth/session/").json()["csrf"]

    def send(self, path, data=None, **options):
        """Post JSON to an account address."""
        reply = self.post(
            f"/api/auth/{path}/", data or {}, format="json", HTTP_X_CSRFTOKEN=self.token, **options
        )
        if reply.content and "csrf" in reply.json():
            self.token = reply.json()["csrf"]
        return reply

    def login(self, email, word=password):
        """Sign in."""
        return self.send("login", {"email": email, "password": word})

    def current_user(self):
        """Return who the server thinks is signed in."""
        return self.get("/api/auth/session/").json()["user"]


@pytest.fixture
def browser(db):
    """Return a fresh browser."""
    return Browser()


@pytest.fixture
def make_user(db):
    """Return a function that creates a confirmed user."""
    from django.contrib.auth.models import Group

    def make(email="owner@example.com", role="Personal owner", **fields):
        values = {"name": "Test User", "is_verified": True, **fields}
        user = User.objects.create_user(email, password, **values)
        user.groups.add(Group.objects.get(name=role))
        return user

    return make


@pytest.fixture
def emailed_code():
    """Return a function that reads the secret from the newest email."""

    def read():
        return re.search(r"#(\S+)", mail.outbox[-1].body).group(1)

    return read
