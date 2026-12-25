"""Profile page and second profile tests (FR1, NFR1)."""

import pytest
from django.core import mail

from apps.accounts.models import User
from apps.accounts.permissions import IsDealer, IsPersonalOwner

from .conftest import Browser, password


@pytest.fixture
def owner(browser, make_user):
    """Return a signed-in personal owner."""
    make_user()
    browser.login("owner@example.com")
    return browser


def ask_email(browser, email="moved@example.com", word=password):
    """Ask for a new address."""
    return browser.send("email", {"email": email, "password": word})


# profiles
def test_add_second_profile_and_switch(owner, rf):
    """T-PRO-01"""
    user = owner.send("roles", {"role": "dealer", "showroom": "Sample Motors"}).json()["user"]
    assert (user["role"], user["roles"]) == ("dealer", ["personal", "dealer"])
    request = rf.get("/")
    request.user = User.objects.get()
    assert IsDealer().has_permission(request, None)
    assert IsPersonalOwner().has_permission(request, None)
    assert owner.send("switch", {"role": "personal"}).json()["user"]["role"] == "personal"


def test_last_profile_opens_at_next_login(owner):
    """T-PRO-02"""
    owner.send("roles", {"role": "dealer", "showroom": "Sample Motors"})
    owner.send("logout")
    assert owner.login("owner@example.com").json()["user"]["role"] == "dealer"


def test_cannot_switch_to_a_profile_not_held(owner):
    """T-PRO-03"""
    assert owner.send("switch", {"role": "dealer"}).status_code == 403
    assert owner.current_user()["roles"] == ["personal"]


@pytest.mark.parametrize(
    "data",
    [
        {"role": "dealer"},
        {"role": "dealer", "showroom": " "},
        {"role": "dealer", "showroom": "s" * 121},
        {"role": "personal"},
        {"role": "admin"},
        {},
    ],
)
def test_add_profile_rejects(owner, data):
    """T-PRO-04"""
    assert owner.send("roles", data).status_code == 400
    assert owner.current_user()["roles"] == ["personal"]


# details
def save(browser, data):
    """Save profile details."""
    return browser.patch("/api/auth/profile/", data, format="json", HTTP_X_CSRFTOKEN=browser.token)


def test_edit_name(owner):
    """T-PRO-05"""
    assert save(owner, {"name": "New Name"}).json()["user"]["name"] == "New Name"


def test_protected_details_cannot_be_edited(owner):
    """T-PRO-06"""
    save(owner, {"email": "sly@example.com", "is_staff": True, "last_role": "dealer"})
    user = User.objects.get()
    assert (user.email, user.is_staff, user.last_role) == ("owner@example.com", False, "")


@pytest.mark.parametrize("data", [{"name": ""}, {"name": "n" * 121}, {"showroom": ""}])
def test_edit_rejects(browser, make_user, data):
    """T-PRO-07"""
    make_user(role="Dealership", showroom="Sample Motors")
    browser.login("owner@example.com")
    assert save(browser, data).status_code == 400


# change email
def test_change_email(owner, emailed_code):
    """T-PRO-08"""
    other = Browser()
    other.login("owner@example.com")
    assert ask_email(owner).json()["user"]["new_email"] == "moved@example.com"
    assert owner.current_user()["email"] == "owner@example.com"
    assert [item.to[0] for item in mail.outbox] == ["moved@example.com", "owner@example.com"]
    mail.outbox.pop()
    details = {"code": emailed_code(), "password": password}
    assert owner.send("email/confirm", details).status_code == 200
    assert owner.current_user()["email"] == "moved@example.com"
    assert other.current_user() is None
    assert mail.outbox[-1].to == ["owner@example.com"]
    assert owner.send("email/confirm", details).status_code == 400
    assert Browser().login("owner@example.com").status_code == 400


def test_link_alone_does_not_move_the_account(owner, emailed_code):
    """T-PRO-09"""
    ask_email(owner)
    mail.outbox.pop()
    reply = Browser().send("email/confirm", {"code": emailed_code(), "password": "Guess-Pass-22"})
    assert reply.status_code == 400
    assert User.objects.get().email == "owner@example.com"


def test_taken_email_gets_the_same_reply(owner, make_user):
    """T-PRO-10"""
    make_user("taken@example.com")
    reply = ask_email(owner, "TAKEN@example.com")
    assert reply.status_code == 200
    assert reply.json()["user"]["new_email"] == "taken@example.com"
    assert "already have" in mail.outbox[0].subject
    assert "#" not in mail.outbox[0].body


@pytest.mark.parametrize(
    "email, word, field",
    [
        ("owner@example.com", password, "email"),
        ("broken", password, "email"),
        ("moved@example.com", "Wrong-Pass-1", "password"),
        ("moved@example.com", "", "password"),
    ],
)
def test_change_email_rejects(owner, email, word, field):
    """T-PRO-11"""
    reply = ask_email(owner, email, word)
    assert reply.status_code == 400
    assert field in reply.json()
    assert not mail.outbox


def test_address_taken_while_waiting(owner, make_user, emailed_code):
    """T-PRO-12"""
    ask_email(owner)
    mail.outbox.pop()
    make_user("moved@example.com")
    details = {"code": emailed_code(), "password": password}
    assert owner.send("email/confirm", details).status_code == 400
    assert owner.current_user()["email"] == "owner@example.com"


def test_unconfirmed_sign_up_does_not_hold_an_address(owner, make_user, emailed_code):
    """T-PRO-13"""
    make_user("moved@example.com", is_verified=False)
    ask_email(owner)
    mail.outbox.pop()
    details = {"code": emailed_code(), "password": password}
    assert owner.send("email/confirm", details).status_code == 200


def test_new_request_and_new_password_cancel_old_links(owner, emailed_code):
    """T-PRO-14"""
    ask_email(owner)
    mail.outbox.pop()
    first = emailed_code()
    ask_email(owner, "second@example.com")
    assert owner.send("email/confirm", {"code": first, "password": password}).status_code == 400
    mail.outbox.pop()
    second = emailed_code()
    user = User.objects.get()
    user.set_password("Brand-New-Pass-9")
    user.save()
    details = {"code": second, "password": "Brand-New-Pass-9"}
    assert owner.send("email/confirm", details).status_code == 400


def test_password_guessing_on_the_profile_page_is_locked(owner):
    """T-PRO-15"""
    codes = [ask_email(owner, word="Wrong-Pass-1").status_code for _ in range(5)]
    assert codes == [400, 400, 400, 400, 429]


@pytest.mark.parametrize("path", ["roles", "switch", "email"])
def test_visitors_have_no_profile_page(browser, path):
    """T-PRO-16"""
    assert browser.send(path, {}).status_code == 401
