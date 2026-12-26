"""Settings of the trial server, used by the browser and speed tests.

It has its own database, writes emails to a folder and never calls a paid service.
"""

import tempfile

from config.settings import *  # noqa: F403

DEBUG = False
SECRET_KEY = "trial-only-" + "x" * 50  # nosec B105
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
FRONTEND_URL = "http://localhost:8001"
CSRF_TRUSTED_ORIGINS = [FRONTEND_URL]
DATABASES["default"]["NAME"] = "apexfleet_app_trial"  # noqa: F405

# plain http on this computer
SECURE_COOKIES = SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = SECURE_SSL_REDIRECT = False
SECURE_HSTS_SECONDS = 0
COOKIE_PREFIX = ""

EMAIL_BACKEND = "django.core.mail.backends.filebased.EmailBackend"
EMAIL_FILE_PATH = BASE_DIR.parent / "e2e" / ".mail"  # noqa: F405
BREVO_API_KEY = ""
GEMINI_API_KEY = "trial"
BACKUP_DAILY = False
STORAGES["private"]["OPTIONS"]["location"] = tempfile.mkdtemp(
    prefix="apexfleet-trial-"
)  # noqa: F405

# many test users share one address
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {  # noqa: F405
    name: "100000/min" for name in REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]  # noqa: F405
}
