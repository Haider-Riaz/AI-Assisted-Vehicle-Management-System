"""Visitor address."""

from django.conf import settings


def client_ip(request):
    """Return the visitor's address, trusting only our own proxies."""
    direct = request.META.get("REMOTE_ADDR", "")
    count = settings.PROXY_COUNT
    hops = [
        hop.strip()
        for hop in request.META.get("HTTP_X_FORWARDED_FOR", "").split(",")
        if hop.strip()
    ]
    return hops[-count] if count and len(hops) >= count else direct
