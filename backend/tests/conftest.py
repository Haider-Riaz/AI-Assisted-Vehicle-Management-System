"""Shared test helpers."""

import re

import pytest
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.accounts.models import User

password = "Karachi-Road-2026"
pdf = b"%PDF-1.4\nsample\n%%EOF\n"
samples = {
    "vehicles": {
        "make": "Honda",
        "model": "Civic",
        "year": 2019,
        "plate": "LEA 4271",
        "mileage": 82000,
        "fuel": "Petrol",
        "ownership": "Owned",
    },
    "expenses": {"category": "Fuel", "amount": "7200", "date": "2026-01-10", "note": "27 litres"},
    "reminders": {"title": "Oil change", "type": "Service", "mileage": 90000},
    "documents": {"title": "Policy", "type": "Insurance"},
}
dealer_samples = {
    "inventory": {
        "make": "Toyota",
        "model": "Aqua",
        "year": 2020,
        "chassis": "NHP10-1001",
        "imported": False,
        "status": "In stock",
        "supplier": "Private seller",
        "acquired": "2026-01-05",
        "purchase": "4000000",
        "asking": "4600000",
    },
    "customers": {"name": "A. Khan", "phone": "0300 1234567"},
    "sales": {"price": "4500000", "date": "2026-02-10"},
    "expenses": {"category": "Rent", "amount": "250000", "date": "2026-02-01", "note": "Rent"},
}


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


class Account:
    """A signed-in user with shortcuts for their own records."""

    def __init__(self, browser, user):
        self.browser = browser
        self.user = user

    def call(self, method, path, data=None, form="json"):
        """Send a request to any address."""
        send = getattr(self.browser, method)
        return send(f"/api/{path}", data, format=form, HTTP_X_CSRFTOKEN=self.browser.token)

    @property
    def area(self):
        """Return the part of the API that belongs to the user's role."""
        return "dealer" if self.user.role == "dealer" else "personal"

    @property
    def samples(self):
        """Return correct details for each kind of record."""
        return dealer_samples if self.area == "dealer" else samples

    def add(self, kind, **data):
        """Create a record and return it, failing the test on any error."""
        reply = self.try_add(kind, **data)
        assert reply.status_code == 201, reply.json()
        return reply.json()

    def try_add(self, kind, **data):
        """Create a record and return the whole reply."""
        return self.call("post", f"{self.area}/{kind}/", {**self.samples[kind], **data})

    def edit(self, kind, pk, **data):
        """Change a record."""
        return self.call("patch", f"{self.area}/{kind}/{pk}/", data)

    def records(self):
        """Return everything the dashboard receives."""
        return self.call("get", f"{self.area}/records/").json()

    def upload(self, content=pdf, name="policy.pdf"):
        """Upload a file and return the whole reply."""
        file = SimpleUploadedFile(name, content)
        return self.call("post", "files/", {"file": file}, form="multipart")


@pytest.fixture
def open_account(make_user):
    """Return a function that signs a new user in."""

    def open_one(email="owner@example.com", role="Personal owner"):
        user = make_user(email, role)
        browser = Browser()
        assert browser.login(email).status_code == 200
        return Account(browser, user)

    return open_one


@pytest.fixture
def owner(open_account):
    """Return a signed-in personal owner."""
    return open_account()


@pytest.fixture
def car(owner):
    """Return a car of the owner."""
    return owner.add("vehicles")


@pytest.fixture
def dealer(open_account):
    """Return a signed-in dealership."""
    return open_account("dealer@example.com", "Dealership")


@pytest.fixture
def stock(dealer):
    """Return a local car in stock."""
    return dealer.add("inventory")


@pytest.fixture
def buyer(dealer):
    """Return a customer."""
    return dealer.add("customers")
