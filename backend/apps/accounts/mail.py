"""Account emails and the one-time links inside them."""

import logging
from concurrent.futures import ThreadPoolExecutor

from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail

from .models import User

log = logging.getLogger("security")
workers = ThreadPoolExecutor(max_workers=2)


class VerifyTokenGenerator(PasswordResetTokenGenerator):
    """Link that stops working once the address is confirmed."""

    key_salt = "accounts.verify"

    def _make_hash_value(self, user, timestamp):
        return f"{super()._make_hash_value(user, timestamp)}{user.is_verified}"


verify_tokens = VerifyTokenGenerator()
reset_tokens = PasswordResetTokenGenerator()


def link(page, user, tokens):
    """Build a link whose secret stays out of server logs."""
    return f"{settings.FRONTEND_URL}/{page}#{user.pk}.{tokens.make_token(user)}"


def open_link(code, tokens):
    """Return the user a link was made for, or nothing if it is not valid."""
    user_id, _, token = code.partition(".")
    try:
        user = User.objects.filter(pk=user_id, is_active=True).first()
    except ValidationError:
        return None
    return user if user and tokens.check_token(user, token) else None


def deliver(user_id, email, subject, body):
    """Send one email, and keep working when the mail server is down."""
    try:
        send_mail(subject, body, None, [email])
    except OSError:
        log.exception("email to user %s failed", user_id)


def send(user, subject, body):
    """Send in the background, so reply times do not show which accounts exist."""
    details = (user.pk, user.email, subject, body)
    if settings.EMAIL_IN_BACKGROUND:
        workers.submit(deliver, *details)
    else:
        deliver(*details)


def send_verify(user):
    """Ask a new user to confirm their address."""
    send(
        user,
        "Confirm your email for apexfleet.ai",
        "Open this link and enter your password to finish. It works for one hour.\n\n"
        f"{link('verify', user, verify_tokens)}\n\n"
        "If you did not create an account, ignore this email.",
    )


def send_exists(user):
    """Tell an existing user that someone tried to register their address."""
    send(
        user,
        "You already have an apexfleet.ai account",
        "Someone tried to use this email address for an account, but you already have one.\n\n"
        f"Sign in: {settings.FRONTEND_URL}/login\n"
        f"Forgot your password: {settings.FRONTEND_URL}/forgot\n\n"
        "If this was not you, nothing has changed and you can ignore this email.",
    )


def send_reset(user):
    """Send a link for choosing a new password."""
    send(
        user,
        "Choose a new apexfleet.ai password",
        "Open this link to choose a new password. It works once, for one hour.\n\n"
        f"{link('reset', user, reset_tokens)}\n\n"
        "If you did not ask for this, ignore this email. Your password has not changed.",
    )
