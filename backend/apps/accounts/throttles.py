"""Rate limits."""

from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle, UserRateThrottle

from .network import client_ip


class AnonThrottle(AnonRateThrottle):
    """Limit visitors by address."""

    def get_ident(self, request):
        return client_ip(request)


class UserThrottle(UserRateThrottle):
    """Limit signed-in users by account."""

    def get_ident(self, request):
        return client_ip(request)


class AddressThrottle(SimpleRateThrottle):
    """Limit one sensitive action by address."""

    def get_cache_key(self, request, view):
        return f"throttle_{self.scope}_{client_ip(request)}"


class LoginThrottle(AddressThrottle):
    scope = "login"


class SignupThrottle(AddressThrottle):
    scope = "signup"


class EmailThrottle(AddressThrottle):
    scope = "email"


class LinkThrottle(AddressThrottle):
    scope = "link"
