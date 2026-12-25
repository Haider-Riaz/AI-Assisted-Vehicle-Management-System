"""Plain replies for database problems."""

import logging

from django.db import DatabaseError, IntegrityError
from rest_framework.response import Response
from rest_framework.views import exception_handler

log = logging.getLogger("security")


def handle(error, context):
    """Hide database details, and tell the user that trying again is safe."""
    if isinstance(error, IntegrityError):
        log.warning("conflicting change: %s", type(error.__cause__).__name__)
        return Response({"detail": "This changed at the same time. Try again"}, status=409)
    if isinstance(error, DatabaseError):
        log.error("database problem: %s", type(error).__name__)
        return Response({"detail": "Nothing was saved. Try again in a moment"}, status=503)
    return exception_handler(error, context)
