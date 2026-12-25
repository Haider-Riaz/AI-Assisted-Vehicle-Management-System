"""Attack and access tests (NFR1, NFR2)."""

import json
from datetime import timedelta

import pytest
from django.conf import settings
from django.core.management import call_command
from django.test import Client, RequestFactory
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import LoginSession, User
from apps.accounts.network import client_ip
from apps.accounts.permissions import IsDealer, IsPersonalOwner
from apps.accounts.sessions import access_cookie, refresh_cookie

from .conftest import Browser, password


@pytest.fixture
def signed_in(browser, make_user):
    """Return a browser that is signed in."""
    make_user()
    assert browser.login("owner@example.com").status_code == 200
    return browser


# guessing
def test_lockout_after_five_failures(browser, make_user):
    """T-SEC-01"""
    make_user()
    codes = [browser.login("owner@example.com", "Wrong-Pass-1").status_code for _ in range(5)]
    assert codes == [400, 400, 400, 400, 429]
    assert browser.login("owner@example.com").status_code == 429


def test_unknown_email_locks_the_same_way(browser):
    """T-SEC-02"""
    codes = [browser.login("nobody@example.com", "Wrong-Pass-1").status_code for _ in range(5)]
    assert codes == [400, 400, 400, 400, 429]


def test_lockout_does_not_block_other_addresses(browser, make_user):
    """T-SEC-03"""
    make_user()
    for _ in range(5):
        browser.login("owner@example.com", "Wrong-Pass-1")
    assert Browser(REMOTE_ADDR="10.0.0.9").login("owner@example.com").status_code == 200


def test_lockout_does_not_block_other_people_on_the_same_wifi(browser, make_user):
    """T-SEC-24"""
    make_user()
    for _ in range(5):
        browser.login("nobody@example.com", "Wrong-Pass-1")
    assert browser.login("owner@example.com").status_code == 200


def test_reset_lifts_the_lock(browser, make_user, emailed_code):
    """T-SEC-25"""
    make_user()
    for _ in range(5):
        browser.login("owner@example.com", "Wrong-Pass-1")
    browser.send("forgot", {"email": "owner@example.com"})
    browser.send("reset", {"code": emailed_code(), "password": "Brand-New-Pass-9"})
    assert browser.login("owner@example.com", "Brand-New-Pass-9").status_code == 200


def test_rate_limit_stops_many_emails_from_one_address(browser):
    """T-SEC-04"""
    codes = [browser.login(f"user{n}@example.com").status_code for n in range(21)]
    assert codes[19] == 400
    assert codes[20] == 429


def test_forged_address_header_is_ignored(settings):
    """T-SEC-05"""
    request = RequestFactory().get("/", HTTP_X_FORWARDED_FOR="1.1.1.1, 2.2.2.2")
    assert client_ip(request) == "127.0.0.1"
    settings.PROXY_COUNT = 1
    assert client_ip(request) == "2.2.2.2"


# injection
@pytest.mark.parametrize(
    "email", ["' OR 1=1 --", "admin@example.com'; DROP TABLE accounts_user;--", '" OR ""="']
)
def test_sql_injection_in_login(browser, make_user, email):
    """T-SEC-06"""
    make_user()
    assert browser.login(email).status_code == 400
    assert browser.login("owner@example.com", "' OR '1'='1").status_code == 400
    assert User.objects.count() == 1


@pytest.mark.parametrize(
    "body", ["[]", '"text"', "{", '{"email": {"a": 1}, "password": []}', "null"]
)
def test_broken_bodies_do_not_crash(browser, body):
    """T-SEC-07"""
    reply = browser.post(
        "/api/auth/login/", body, content_type="application/json", HTTP_X_CSRFTOKEN=browser.token
    )
    assert reply.status_code == 400


def test_signup_cannot_grant_extra_rights(browser):
    """T-SEC-08"""
    browser.send(
        "signup",
        {
            "email": "sly@example.com",
            "password": password,
            "name": "Sly",
            "role": "personal",
            "is_staff": True,
            "is_superuser": True,
            "is_verified": True,
        },
    )
    user = User.objects.get()
    assert not (user.is_staff or user.is_superuser or user.is_verified)


# cookies and tokens
def test_cookies_are_hidden_from_scripts(signed_in):
    """T-SEC-09"""
    for name in (access_cookie, refresh_cookie):
        assert signed_in.cookies[name]["httponly"]
        assert signed_in.cookies[name]["samesite"] == "Strict"
    reply = signed_in.send("refresh")
    assert signed_in.cookies[access_cookie].value not in json.dumps(reply.json())


@pytest.mark.parametrize("path", ["login", "logout", "refresh", "signup", "forgot", "reset"])
def test_post_without_forgery_token(db, path):
    """T-SEC-10"""
    client = APIClient(enforce_csrf_checks=True)
    assert client.post(f"/api/auth/{path}/", {}, format="json").status_code == 403


def test_post_from_another_site(browser):
    """T-SEC-11"""
    reply = browser.send("login", {}, HTTP_ORIGIN="https://evil.example")
    assert reply.status_code == 403


def test_logout_cancels_a_copied_token(signed_in):
    """T-SEC-12"""
    thief = Browser()
    for name in (access_cookie, refresh_cookie):
        thief.cookies[name] = signed_in.cookies[name].value
    assert thief.current_user()
    assert signed_in.send("logout").status_code == 204
    assert thief.current_user() is None
    assert thief.send("refresh").json()["user"] is None


def test_replayed_renewal_token_closes_the_session(signed_in):
    """T-SEC-13"""
    stolen = signed_in.cookies[refresh_cookie].value
    signed_in.send("refresh")
    LoginSession.objects.update(rotated_at=timezone.now() - timedelta(minutes=1))
    thief = Browser()
    thief.cookies[refresh_cookie] = stolen
    assert thief.send("refresh").json()["user"] is None
    assert signed_in.current_user() is None


def test_two_tabs_can_renew_together(signed_in):
    """T-SEC-14"""
    second = Browser()
    second.cookies[refresh_cookie] = signed_in.cookies[refresh_cookie].value
    assert signed_in.send("refresh").json()["user"]
    assert second.send("refresh").json()["user"]


@pytest.mark.parametrize("kind", ["changed", "unsigned", "expired", "no session"])
def test_bad_access_tokens(signed_in, kind):
    """T-SEC-15"""
    good = signed_in.cookies[access_cookie].value
    if kind == "changed":
        head, body, sign = good.split(".")
        bad = f"{head}.{body[:-2]}xx.{sign}"
    elif kind == "unsigned":
        bad = "eyJhbGciOiJub25lIn0." + good.split(".")[1] + "."
    else:
        token = AccessToken()
        if kind == "expired":
            token["sid"] = str(LoginSession.objects.get().id)
            token.set_exp(lifetime=-timedelta(seconds=1))
        bad = str(token)
    signed_in.cookies[access_cookie] = bad
    assert signed_in.current_user() is None


def test_session_ends_after_seven_days(signed_in):
    """T-SEC-16"""
    LoginSession.objects.update(expires_at=timezone.now())
    assert signed_in.current_user() is None
    assert signed_in.send("refresh").json()["user"] is None


def test_switched_off_account_is_out_at_once(signed_in):
    """T-SEC-17"""
    User.objects.update(is_active=False)
    assert signed_in.current_user() is None
    assert signed_in.send("refresh").json()["user"] is None


# roles
def test_each_role_only_passes_its_own_rule(make_user):
    """T-SEC-18"""
    owner = make_user()
    dealer = make_user("dealer@example.com", "Dealership")
    waiting = make_user("waiting@example.com", is_verified=False)
    request = RequestFactory().get("/")
    results = []
    for user in (owner, dealer, waiting):
        request.user = user
        results.append(
            (
                IsPersonalOwner().has_permission(request, None),
                IsDealer().has_permission(request, None),
            )
        )
    assert results == [(True, False), (False, True), (False, False)]


# storage and headers
def test_password_is_stored_as_argon2(make_user):
    """T-SEC-19"""
    assert make_user().password.startswith("argon2$argon2id$")


def test_reply_headers(browser):
    """T-SEC-20"""
    reply = browser.get("/api/auth/session/")
    assert reply["Cache-Control"] == "no-store"
    assert reply["X-Frame-Options"] == "DENY"
    assert reply["X-Content-Type-Options"] == "nosniff"
    assert "default-src 'none'" in reply["Content-Security-Policy"]


def test_unknown_address_gives_nothing_away(browser):
    """T-SEC-21"""
    reply = browser.get("/api/secret/")
    assert reply.status_code == 404
    assert reply.json() == {"detail": "Not found"}


def test_admin_login_is_locked_too(browser):
    """T-SEC-22"""
    User.objects.create_superuser("admin@example.com", password, name="Admin")
    page = f"/{settings.ADMIN_PATH}login/"
    details = {"username": "admin@example.com", "password": "Wrong-Pass-1"}
    for _ in range(5):
        reply = Client().post(page, details)
    assert reply.status_code == 429


def test_models_match_migrations(db):
    """T-SEC-23"""
    call_command("makemigrations", "--check", "--dry-run")
