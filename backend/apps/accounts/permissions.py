"""Access rules for the two profiles."""

from rest_framework.permissions import BasePermission


class HasRole(BasePermission):
    """Allow verified users of one profile only."""

    role = None
    message = "This page belongs to a different account type"

    def has_permission(self, request, view):
        user = request.user
        return bool(user.is_authenticated and user.is_verified and self.role in user.roles)


class IsPersonalOwner(HasRole):
    """Allow personal owners."""

    role = "personal"


class IsDealer(HasRole):
    """Allow dealerships."""

    role = "dealer"
