"""Sign-up, login and password tests (FR1)."""

import pytest
from django.core import mail

from apps.accounts.models import User

from .conftest import Browser, password

signup = {
    "email": "new@example.com",
    "password": password,
    "name": "New Owner",
    "role": "personal",
}


# sign-up
def test_signup_verify_and_enter(browser, emailed_code):
    """T-ACC-01"""
    assert browser.send("signup", signup).status_code == 202
    assert browser.login(signup["email"]).json()["code"] == "unverified"
    reply = browser.send("verify", {"code": emailed_code(), "password": password})
    assert reply.status_code == 200
    assert browser.current_user()["role"] == "personal"


def test_dealer_signup_keeps_showroom(browser, emailed_code):
    """T-ACC-02"""
    browser.send("signup", {**signup, "role": "dealer", "showroom": "Sample Motors"})
    reply = browser.send("verify", {"code": emailed_code(), "password": password})
    assert reply.json()["user"]["showroom"] == "Sample Motors"
    assert reply.json()["user"]["role"] == "dealer"


@pytest.mark.parametrize(
    "change, field",
    [
        ({"email": "not-an-email"}, "email"),
        ({"email": ""}, "email"),
        ({"email": "a" * 250 + "@example.com"}, "email"),
        ({"name": "   "}, "name"),
        ({"name": "n" * 121}, "name"),
        ({"role": "admin"}, "role"),
        ({"role": "dealer"}, "showroom"),
        ({"password": "Short-1234A"}, "password"),
        ({"password": "alllowercase2026"}, "password"),
        ({"password": "ALLUPPERCASE2026"}, "password"),
        ({"password": "NoNumbersInHere"}, "password"),
        ({"password": "1" * 129}, "password"),
    ],
)
def test_signup_rejects(browser, change, field):
    """T-ACC-03"""
    reply = browser.send("signup", {**signup, **change})
    assert reply.status_code == 400
    assert field in reply.json()
    assert not User.objects.exists()


def test_password_of_exactly_twelve(browser):
    """T-ACC-04"""
    assert browser.send("signup", {**signup, "password": "Karachi-Rd-7"}).status_code == 202


def test_known_email_gets_the_same_reply(browser, make_user):
    """T-ACC-05"""
    user = make_user("taken@example.com")
    known = browser.send(
        "signup", {**signup, "email": "TAKEN@example.com", "password": "Other-Pass-2026"}
    )
    fresh = browser.send("signup", signup)
    assert (known.status_code, known.json()) == (fresh.status_code, fresh.json())
    assert "already have" in mail.outbox[0].subject
    user.refresh_from_db()
    assert user.check_password(password)


def test_prepared_account_cannot_be_taken_over(browser, emailed_code):
    """T-ACC-06"""
    browser.send("signup", {**signup, "password": "Attacker-Pass-1"})
    old_code = emailed_code()
    browser.send("signup", signup)
    assert (
        browser.send("verify", {"code": old_code, "password": "Attacker-Pass-1"}).status_code == 400
    )
    wrong = browser.send("verify", {"code": emailed_code(), "password": "Attacker-Pass-1"})
    assert wrong.status_code == 400
    assert not User.objects.get().is_verified
    assert browser.send("verify", {"code": emailed_code(), "password": password}).status_code == 200


def test_verify_link_works_once(browser, emailed_code):
    """T-ACC-07"""
    browser.send("signup", signup)
    details = {"code": emailed_code(), "password": password}
    assert browser.send("verify", details).status_code == 200
    assert browser.send("verify", details).status_code == 400


@pytest.mark.parametrize("code", ["x", "a.b", ".", "0" * 200])
def test_bad_codes(browser, code):
    """T-ACC-08"""
    assert browser.send("verify", {"code": code, "password": password}).status_code == 400
    assert browser.send("reset", {"code": code, "password": password}).status_code == 400


# login
def test_login_ignores_letter_case(browser, make_user):
    """T-ACC-09"""
    make_user()
    assert browser.login(" OWNER@Example.com ").status_code == 200


def test_wrong_password_and_unknown_email_look_the_same(browser, make_user):
    """T-ACC-10"""
    make_user()
    wrong = browser.login("owner@example.com", "Wrong-Pass-2026")
    unknown = browser.login("nobody@example.com", "Wrong-Pass-2026")
    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json() == unknown.json()


def test_disabled_account_cannot_enter(browser, make_user):
    """T-ACC-11"""
    make_user(is_active=False)
    assert browser.login("owner@example.com").status_code == 400


def test_admin_account_cannot_use_the_pages(browser):
    """T-ACC-12"""
    User.objects.create_superuser("admin@example.com", password, name="Admin")
    assert browser.login("admin@example.com").status_code == 403


# password
def test_reset_changes_password_and_signs_out_everywhere(browser, make_user, emailed_code):
    """T-ACC-13"""
    make_user()
    browser.login("owner@example.com")
    other = Browser()
    other.send("forgot", {"email": "owner@example.com"})
    details = {"code": emailed_code(), "password": "Brand-New-Pass-9"}
    assert other.send("reset", details).status_code == 200
    assert browser.current_user() is None
    assert other.send("reset", details).status_code == 400
    assert other.login("owner@example.com").status_code == 400
    assert other.login("owner@example.com", "Brand-New-Pass-9").status_code == 200


def test_reset_refuses_weak_password(browser, make_user, emailed_code):
    """T-ACC-14"""
    make_user()
    browser.send("forgot", {"email": "owner@example.com"})
    reply = browser.send("reset", {"code": emailed_code(), "password": "weak"})
    assert reply.status_code == 400
    assert "password" in reply.json()


def test_forgot_does_not_reveal_accounts(browser, make_user):
    """T-ACC-15"""
    make_user()
    known = browser.send("forgot", {"email": "owner@example.com"})
    unknown = browser.send("forgot", {"email": "nobody@example.com"})
    assert (known.status_code, known.json()) == (unknown.status_code, unknown.json())
    assert len(mail.outbox) == 1


def test_resend_only_reaches_unconfirmed_users(browser, make_user):
    """T-ACC-16"""
    make_user()
    make_user("waiting@example.com", is_verified=False)
    browser.send("resend", {"email": "owner@example.com"})
    assert not mail.outbox
    browser.send("resend", {"email": "waiting@example.com"})
    assert mail.outbox[0].to == ["waiting@example.com"]


def test_mail_server_failure_does_not_break_signup(browser, monkeypatch):
    """T-ACC-17"""

    def fail(*args, **options):
        raise ConnectionRefusedError

    monkeypatch.setattr("apps.accounts.mail.send_mail", fail)
    assert browser.send("signup", signup).status_code == 202
