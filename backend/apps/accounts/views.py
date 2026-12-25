"""Account addresses of the API."""

import logging

from axes.handlers.proxy import AxesProxyHandler
from django.contrib.auth import authenticate, user_logged_in
from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import Group
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token, rotate_token
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from config.views import locked_text

from . import mail
from .models import User, roles
from .network import client_ip
from .serializers import (
    EmailSerializer,
    LinkSerializer,
    LoginSerializer,
    SignupSerializer,
    UserSerializer,
    check_password,
)
from .sessions import (
    clear_cookies,
    end_all_sessions,
    end_session,
    refresh_cookie,
    renew_session,
    set_cookies,
    start_session,
)
from .throttles import EmailThrottle, LoginThrottle, LinkThrottle, SignupThrottle

log = logging.getLogger("security")

check_email = "Check your email for a link"
bad_link = "This link has expired or was already used"
wrong_login = "The email or password is wrong"


class PublicView(APIView):
    """An address that works without a login."""

    permission_classes = [AllowAny]

    def checked(self, serializer_class):
        """Return the checked request data."""
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data


class PasswordView(PublicView):
    """An address that checks a password and opens a login."""

    def sign_in(self, request, email, password):
        """Return a signed-in reply, or the reason it was refused."""
        raw_request = request._request
        user = authenticate(raw_request, username=email, password=password)
        if not AxesProxyHandler.is_allowed(raw_request, {"username": email}):
            log.warning("login locked for address %s", client_ip(raw_request))
            return Response({"detail": locked_text}, status=429)
        if not user:
            return Response({"detail": wrong_login}, status=400)
        refusal = self.confirm(user)
        if refusal:
            return refusal
        if not user.role:
            return Response({"detail": "This account can only use the admin pages"}, status=403)

        user_logged_in.send(sender=User, request=raw_request, user=user)
        access, refresh = start_session(user)
        rotate_token(raw_request)
        response = Response({"user": UserSerializer(user).data, "csrf": get_token(raw_request)})
        set_cookies(response, access, refresh)
        log.info("user %s signed in", user.pk)
        return response

    def confirm(self, user):
        """Refuse users who have not confirmed their address."""
        if user.is_verified:
            return None
        return Response({"detail": "Confirm your email first", "code": "unverified"}, status=403)


class SessionView(PublicView):
    """Tells the pages who is signed in and hands out the forgery token."""

    def get(self, request):
        user = request.user if request.user.is_authenticated else None
        return Response(
            {"user": UserSerializer(user).data if user else None, "csrf": get_token(request)}
        )


class SignupView(PublicView):
    """Creates an account, with the same reply whether or not the email is new."""

    throttle_classes = [SignupThrottle]

    def post(self, request):
        values = self.checked(SignupSerializer)
        try:
            user = self.save(values)
        except IntegrityError:
            return Response({"detail": check_email}, status=202)
        mail.send_exists(user) if user.is_verified else mail.send_verify(user)
        return Response({"detail": check_email}, status=202)

    @transaction.atomic
    def save(self, values):
        """Save the user, replacing an earlier sign-up that was never confirmed."""
        password = make_password(values["password"])
        user = User.objects.select_for_update().filter(email=values["email"]).first()
        if user and (user.is_verified or not user.is_active):
            return user
        user = user or User(email=values["email"])
        user.name = values["name"]
        user.showroom = values["showroom"]
        user.password = password
        user.last_role = values["role"]
        user.save()
        user.groups.set([Group.objects.get(name=roles[values["role"]])])
        log.info("account %s created as %s", user.pk, values["role"])
        return user


class VerifyView(PasswordView):
    """Confirms an email address and signs in.

    The password is asked for so that nobody can prepare an account
    in someone else's name and wait for them to open the link.
    """

    throttle_classes = [LoginThrottle]

    def post(self, request):
        values = self.checked(LinkSerializer)
        user = mail.open_link(values["code"], mail.verify_tokens)
        if not user:
            return Response({"detail": bad_link}, status=400)
        return self.sign_in(request, user.email, values["password"])

    def confirm(self, user):
        """Mark the address as confirmed, now that link and password match."""
        user.is_verified = True
        user.save(update_fields=["is_verified"])


class ResendView(PublicView):
    """Sends the confirmation link again."""

    throttle_classes = [EmailThrottle]

    def post(self, request):
        email = self.checked(EmailSerializer)["email"]
        user = User.objects.filter(email=email, is_active=True, is_verified=False).first()
        if user:
            mail.send_verify(user)
        return Response({"detail": check_email}, status=202)


class LoginView(PasswordView):
    """Signs a user in."""

    throttle_classes = [LoginThrottle]

    def post(self, request):
        values = self.checked(LoginSerializer)
        return self.sign_in(request, values["email"], values["password"])


class RefreshView(PublicView):
    """Renews a login that is about to run out."""

    def post(self, request):
        renewed = renew_session(request.COOKIES.get(refresh_cookie, ""))
        if not renewed:
            response = Response({"user": None})
            clear_cookies(response)
            return response
        user, access, refresh = renewed
        response = Response({"user": UserSerializer(user).data})
        set_cookies(response, access, refresh)
        return response


class LogoutView(PublicView):
    """Signs a user out and cancels the login on the server."""

    def post(self, request):
        end_session(request.COOKIES.get(refresh_cookie, ""))
        response = Response(status=204)
        clear_cookies(response)
        return response


class ForgotView(PublicView):
    """Sends a password link, with the same reply for unknown addresses."""

    throttle_classes = [EmailThrottle]

    def post(self, request):
        email = self.checked(EmailSerializer)["email"]
        user = User.objects.filter(email=email, is_active=True).first()
        if user:
            mail.send_reset(user)
        return Response({"detail": check_email}, status=202)


class ResetView(PublicView):
    """Saves a new password and signs the user out everywhere."""

    throttle_classes = [LinkThrottle]

    def post(self, request):
        values = self.checked(LinkSerializer)
        user = mail.open_link(values["code"], mail.reset_tokens)
        if not user:
            return Response({"detail": bad_link}, status=400)
        check_password(values["password"], user)
        user.set_password(values["password"])
        user.is_verified = True
        user.save(update_fields=["password", "is_verified"])
        end_all_sessions(user)
        AxesProxyHandler.reset_attempts(username=user.email)
        log.info("user %s chose a new password", user.pk)
        return Response({"detail": "Password changed"})
