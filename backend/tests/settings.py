"""Settings for the test run."""

from config.settings import *  # noqa: F403

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
EMAIL_IN_BACKGROUND = False
SECURE_SSL_REDIRECT = False
PROXY_COUNT = 0
