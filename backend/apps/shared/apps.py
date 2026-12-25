"""Shared app."""

from django.apps import AppConfig


class SharedConfig(AppConfig):
    """Parts used by every record."""

    name = "apps.shared"
