"""Login tokens, kept in cookies that page scripts cannot read."""

import logging
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from .models import LoginSession

log = logging.getLogger("security")

access_cookie = f"{settings.COOKIE_PREFIX}access"
refresh_cookie = f"{settings.COOKIE_PREFIX}refresh"
refresh_path = "/api/auth/"
grace = timedelta(seconds=20)


def make_access(session):
    """Create a short-lived access token."""
    token = AccessToken()
    token["sid"] = str(session.id)
    return str(token)


def make_refresh(session):
    """Create a renewal token that never outlives its session."""
    token = RefreshToken()
    token["sid"] = str(session.id)
    left = session.expires_at - timezone.now()
    token.set_exp(lifetime=min(left, timedelta(hours=settings.IDLE_HOURS)))
    return token


def start_session(user):
    """Open a session and return its access and renewal tokens."""
    expires = timezone.now() + timedelta(days=settings.SESSION_DAYS)
    session = LoginSession(user=user, expires_at=expires)
    refresh = make_refresh(session)
    session.token_id = refresh["jti"]
    session.save()
    return make_access(session), str(refresh)


def renew_session(raw_token):
    """Swap a renewal token, and cancel the session if an old one is replayed."""
    try:
        token = RefreshToken(raw_token)
    except TokenError:
        return None

    with transaction.atomic():
        session = (
            LoginSession.objects.select_for_update()
            .filter(id=token.get("sid"), user__is_active=True)
            .first()
        )
        if not session or not session.is_open:
            return None

        now = timezone.now()
        if token["jti"] == session.token_id:
            refresh = make_refresh(session)
            session.previous_id = session.token_id
            session.token_id = refresh["jti"]
            session.rotated_at = now
            session.save(update_fields=["previous_id", "token_id", "rotated_at"])
            return session.user, make_access(session), str(refresh)

        # second tab renewing at the same moment
        if token["jti"] == session.previous_id and now - session.rotated_at < grace:
            return session.user, make_access(session), None

        session.ended_at = now
        session.save(update_fields=["ended_at"])
        log.warning("replayed token, session %s cancelled", session.id)
        return None


def end_session(raw_token):
    """Cancel the session a token belongs to."""
    try:
        token = RefreshToken(raw_token)
    except TokenError:
        return
    LoginSession.objects.filter(id=token.get("sid"), ended_at=None).update(ended_at=timezone.now())


def end_all_sessions(user):
    """Sign a user out of every browser."""
    user.login_sessions.filter(ended_at=None).update(ended_at=timezone.now())


def set_cookies(response, access, refresh=None):
    """Attach the login cookies to a reply."""
    options = {"httponly": True, "secure": settings.SECURE_COOKIES, "samesite": "Strict"}
    response.set_cookie(
        access_cookie, access, max_age=settings.ACCESS_MINUTES * 60, path="/api/", **options
    )
    if refresh:
        response.set_cookie(
            refresh_cookie,
            refresh,
            max_age=settings.IDLE_HOURS * 3600,
            path=refresh_path,
            **options,
        )


def clear_cookies(response):
    """Remove the login cookies."""
    response.delete_cookie(access_cookie, path="/api/", samesite="Strict")
    response.delete_cookie(refresh_cookie, path=refresh_path, samesite="Strict")
