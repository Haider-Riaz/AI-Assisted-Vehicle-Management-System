"""Checks everything the account pages send."""

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from rest_framework import serializers

from .models import User, clean_email, roles


class UserSerializer(serializers.ModelSerializer):
    """What the pages may know about the signed-in user."""

    class Meta:
        model = User
        fields = ["id", "email", "name", "showroom", "role", "roles", "joined_at"]
        read_only_fields = fields


class EmailSerializer(serializers.Serializer):
    """An email address."""

    email = serializers.EmailField(max_length=254)

    def validate_email(self, value):
        return clean_email(value)


class LoginSerializer(EmailSerializer):
    """Login details."""

    password = serializers.CharField(max_length=128, trim_whitespace=False)


class SignupSerializer(LoginSerializer):
    """New account details."""

    name = serializers.CharField(max_length=120)
    role = serializers.ChoiceField(choices=list(roles))
    showroom = serializers.CharField(max_length=120, allow_blank=True, default="")

    def validate(self, values):
        """Ask dealers for a showroom and check the password rules."""
        if values["role"] != "dealer":
            values["showroom"] = ""
        elif not values["showroom"]:
            raise serializers.ValidationError({"showroom": "Enter your showroom name"})
        user = User(email=values["email"], name=values["name"], showroom=values["showroom"])
        check_password(values["password"], user)
        return values


class LinkSerializer(serializers.Serializer):
    """A password with the secret part of an emailed link."""

    code = serializers.CharField(max_length=200)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


def check_password(password, user):
    """Apply the password rules and report them on the password field."""
    try:
        validate_password(password, user)
    except ValidationError as error:
        raise serializers.ValidationError({"password": error.messages}) from error
