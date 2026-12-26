"""Builds the technical documentation from the code."""

import os
import sys
from pathlib import Path

backend = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(backend))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
for name in ("SECRET_KEY", "DB_NAME", "DB_USER", "DB_PASSWORD"):
    os.environ.setdefault(name, "documentation-only")
os.environ.setdefault("FRONTEND_URL", "http://localhost:5173")

import django

django.setup()

project = "apexfleet.ai"
author = "Apex Forge"
copyright = "2026, Apex Forge"
extensions = ["myst_parser", "sphinx.ext.autodoc", "sphinx.ext.viewcode"]
exclude_patterns = ["_build", "technology-evaluation.md"]
html_theme = "furo"
html_title = "apexfleet.ai"
myst_heading_anchors = 3
autodoc_member_order = "bysource"
autodoc_default_options = {
    "members": True,
    "show-inheritance": True,
    "exclude-members": "DoesNotExist, MultipleObjectsReturned, objects, Meta, name",
}


def shorten(app, what, name, thing, options, lines):
    """Drop the field lists that Django writes by itself."""
    if what == "class" and lines and lines[0].startswith(f"{thing.__name__}("):
        lines.clear()


def setup(app):
    """Connect the step above."""
    app.connect("autodoc-process-docstring", shorten)
