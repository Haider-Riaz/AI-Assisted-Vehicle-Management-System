"""Users and their login sessions."""

import uuid

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone

personal = "Personal owner"
dealer = "Dealership"
roles = {"personal": personal, "dealer": dealer}


def clean_email(email):
    """Return the one form in which an address is stored and looked up."""
    return (email or "").strip().lower()


class UserManager(BaseUserManager):
    """Creates users."""

    def create_user(self, email, password=None, **fields):
        """Save a user with a hashed password."""
        user = self.model(email=clean_email(email), **fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **fields):
        """Save an administrator."""
        fields.update(is_staff=True, is_superuser=True, is_verified=True)
        return self.create_user(email, password, **fields)

    def get_by_natural_key(self, email):
        """Find a user whatever letter case was typed."""
        return self.get(email=clean_email(email))


class User(AbstractBaseUser, PermissionsMixin):
    """A person who logs in with an email address."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(max_length=254, unique=True)
    name = models.CharField(max_length=120)
    showroom = models.CharField(max_length=120, blank=True)
    last_role = models.CharField(max_length=10, blank=True)
    new_email = models.EmailField(max_length=254, blank=True)
    ai_consent = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    joined_at = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["name"]

    class Meta:
        constraints = [models.UniqueConstraint(Lower("email"), name="unique_email")]

    def __str__(self):
        return self.email

    @property
    def roles(self):
        """List the profiles the user holds, taken from their groups."""
        names = {group.name for group in self.groups.all()}
        return [key for key, name in roles.items() if name in names]

    @property
    def role(self):
        """Return the profile that was used last."""
        held = self.roles
        if self.last_role in held:
            return self.last_role
        return held[0] if held else None


class LoginSession(models.Model):
    """One signed-in browser, which can be cancelled at any time."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="login_sessions")
    token_id = models.CharField(max_length=64)
    previous_id = models.CharField(max_length=64, blank=True)
    rotated_at = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    ended_at = models.DateTimeField(null=True, blank=True)

    @property
    def is_open(self):
        """Tell whether the session can still be used."""
        return self.ended_at is None and self.expires_at > timezone.now()
