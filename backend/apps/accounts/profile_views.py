"""Profile page of the API."""

import logging

from axes.handlers.proxy import AxesProxyHandler
from django.contrib.auth import authenticate
from django.contrib.auth.models import Group
from django.db import IntegrityError, transaction
from rest_framework.response import Response
from rest_framework.views import APIView

from config.views import locked_text

from . import mail
from .models import User, roles
from .serializers import (
    LinkSerializer,
    LoginSerializer,
    NewRoleSerializer,
    ProfileSerializer,
    RoleSerializer,
    UserSerializer,
)
from .sessions import end_all_sessions
from .throttles import EmailThrottle, LoginThrottle
from .views import PasswordView, bad_link

log = logging.getLogger("security")


class AccountView(APIView):
    """An address that works on the signed-in user's own account."""

    def checked(self, serializer_class, **options):
        """Return the serializer after checking the request data."""
        serializer = serializer_class(data=self.request.data, **options)
        serializer.is_valid(raise_exception=True)
        return serializer

    def reply(self):
        """Return the account as it is now."""
        user = User.objects.get(pk=self.request.user.pk)
        return Response({"user": UserSerializer(user).data})


class ProfileView(AccountView):
    """Saves the name and showroom."""

    def patch(self, request):
        self.checked(ProfileSerializer, instance=request.user, partial=True).save()
        return self.reply()


class AddRoleView(AccountView):
    """Adds the second profile to an account and opens it."""

    def post(self, request):
        values = self.checked(NewRoleSerializer).validated_data
        user, role = request.user, values["role"]
        if role in user.roles:
            return Response({"detail": "You already have this profile"}, status=400)
        with transaction.atomic():
            user.groups.add(Group.objects.get(name=roles[role]))
            user.last_role = role
            if role == "dealer":
                user.showroom = values["showroom"]
            user.save(update_fields=["last_role", "showroom"])
        log.info("user %s added profile %s", user.pk, role)
        return self.reply()


class SwitchView(AccountView):
    """Remembers which of the user's own profiles is open."""

    def post(self, request):
        role = self.checked(RoleSerializer).validated_data["role"]
        if role not in request.user.roles:
            return Response({"detail": "You do not have this profile"}, status=403)
        request.user.last_role = role
        request.user.save(update_fields=["last_role"])
        return self.reply()


class ChangeEmailView(AccountView):
    """Asks to move the account to another address.

    The reply is the same when the address is taken, so that nobody
    can use this page to find out who has an account.
    """

    throttle_classes = [EmailThrottle]

    def post(self, request):
        values = self.checked(LoginSerializer).validated_data
        user, new_email = request.user, values["email"]
        if new_email == user.email:
            return Response({"email": ["This is already your email address"]}, status=400)

        raw_request = request._request
        known = authenticate(raw_request, username=user.email, password=values["password"])
        if not AxesProxyHandler.is_allowed(raw_request, {"username": user.email}):
            return Response({"detail": locked_text}, status=429)
        if known != user:
            return Response({"password": ["The password is wrong"]}, status=400)

        user.new_email = new_email
        user.save(update_fields=["new_email"])
        owner = User.objects.filter(email=new_email, is_verified=True).first()
        mail.send_exists(owner) if owner else mail.send_new_email(user)
        mail.send_change_warning(user)
        log.info("user %s asked for a new email", user.pk)
        return self.reply()


class ConfirmEmailView(PasswordView):
    """Moves the account to the new address and signs in.

    The password is asked for because the address may belong to a
    stranger if it was typed wrong.
    """

    throttle_classes = [LoginThrottle]

    def post(self, request):
        values = self.checked(LinkSerializer)
        user = mail.open_link(values["code"], mail.new_email_tokens)
        if not user or not user.new_email:
            return Response({"detail": bad_link}, status=400)
        return self.sign_in(request, user.email, values["password"])

    def confirm(self, user):
        """Save the new address and sign out every other browser."""
        old_email, user.email, user.new_email = user.email, user.new_email, ""
        try:
            with transaction.atomic():
                User.objects.filter(email=user.email, is_verified=False).delete()
                user.save(update_fields=["email", "new_email"])
        except IntegrityError:
            return Response({"detail": bad_link}, status=400)
        end_all_sessions(user)
        mail.send_changed(user, old_email)
        log.info("user %s changed email", user.pk)
        return None
