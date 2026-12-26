"""Settings for the test run."""

import tempfile

from config.settings import *  # noqa: F403

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
EMAIL_IN_BACKGROUND = False
SECURE_SSL_REDIRECT = False
PROXY_COUNT = 0
BACKUP_DAILY = False
GEMINI_API_KEY = "test-key"
IMPORT_PAGES = ["https://rates.example/a", "https://rates.example/b"]
STORAGES["private"]["OPTIONS"]["location"] = tempfile.mkdtemp(prefix="apexfleet-")  # noqa: F405
