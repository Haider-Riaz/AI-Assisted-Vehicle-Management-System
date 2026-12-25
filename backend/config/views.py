"""Project level replies."""

from django.conf import settings
from django.db import connection
from django.http import FileResponse, JsonResponse
from django.views.decorators.http import require_safe

locked_text = "Too many attempts. Wait 15 minutes or reset your password"


def locked_out(request, *details):
    """Answer a login that is locked after repeated failures."""
    return JsonResponse({"detail": locked_text}, status=429)


def csrf_failure(request, reason=""):
    """Answer a failed forgery check without giving the reason away."""
    return JsonResponse({"detail": "Refresh the page and try again"}, status=403)


def not_found(request, exception=None):
    """Answer an unknown address."""
    return JsonResponse({"detail": "Not found"}, status=404)


def server_error(request):
    """Answer an unexpected failure without details."""
    return JsonResponse({"detail": "Something went wrong. Try again"}, status=500)


@require_safe
def health(request):
    """Tell a monitor that the server and its database answer."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    return JsonResponse({"status": "ok"})


@require_safe
def page(request):
    """Send the app, which decides by itself what the address shows."""
    index = settings.PAGES_DIR / "index.html"
    if not index.is_file():
        return not_found(request)
    reply = FileResponse(index.open("rb"), content_type="text/html; charset=utf-8")
    reply["Cache-Control"] = "no-cache"
    return reply
