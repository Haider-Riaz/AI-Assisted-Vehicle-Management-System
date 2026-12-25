"""Reads the login cookie on every request."""

from rest_framework.authentication import BaseAuthentication, SessionAuthentication
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken

from .models import LoginSession
from .sessions import access_cookie


class CookieAuthentication(BaseAuthentication):
    """Identify the user from the access cookie."""

    def authenticate(self, request):
        """Check for forged requests, then return the user of an open session."""
        SessionAuthentication().enforce_csrf(request)
        raw_token = request.COOKIES.get(access_cookie)
        if not raw_token:
            return None
        try:
            token = AccessToken(raw_token)
        except TokenError:
            return None
        session = LoginSession.objects.select_related("user").filter(id=token.get("sid")).first()
        if not session or not session.is_open or not session.user.is_active:
            return None
        return session.user, session

    def authenticate_header(self, request):
        """Make missing logins answer 401 instead of 403."""
        return "Cookie"
