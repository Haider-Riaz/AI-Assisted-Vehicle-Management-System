"""Project settings, read from the environment."""

from datetime import timedelta
from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env()
env.read_env(BASE_DIR / ".env")

DEBUG = env.bool("DEBUG", default=False)
SECRET_KEY = env("SECRET_KEY")
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=[])
FRONTEND_URL = env("FRONTEND_URL").rstrip("/")
ADMIN_PATH = env("ADMIN_PATH", default="admin/")

# apps
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "axes",
    "apps.shared",
    "apps.accounts",
    "apps.vehicles",
    "apps.documents",
    "apps.inventory",
    "apps.sales",
    "apps.expenses",
    "apps.reminders",
    "apps.assistant",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "config.middleware.HeadersMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "axes.middleware.AxesMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

# database
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("DB_NAME"),
        "USER": env("DB_USER"),
        "PASSWORD": env("DB_PASSWORD"),
        "HOST": env("DB_HOST", default="localhost"),
        "PORT": env("DB_PORT", default="5432"),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
        "OPTIONS": {"sslmode": env("DB_SSLMODE", default="prefer")},
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# shared by every server process, so rate limits cannot be dodged
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "cache_entries",
    }
}

# passwords
AUTH_USER_MODEL = "accounts.User"
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
        "OPTIONS": {"user_attributes": ("email", "name", "showroom")},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "apps.accounts.validators.MixedCharactersValidator"},
]
PASSWORD_RESET_TIMEOUT = 60 * 60

# lockout after repeated failures
AUTHENTICATION_BACKENDS = [
    "axes.backends.AxesStandaloneBackend",
    "django.contrib.auth.backends.ModelBackend",
]
AXES_USERNAME_FORM_FIELD = "username"
AXES_FAILURE_LIMIT = 5
AXES_COOLOFF_TIME = timedelta(minutes=15)
AXES_LOCKOUT_PARAMETERS = [["username", "ip_address"]]
AXES_RESET_ON_SUCCESS = True
AXES_LOCKOUT_CALLABLE = "config.views.locked_out"
AXES_CLIENT_IP_CALLABLE = "apps.accounts.network.client_ip"
PROXY_COUNT = env.int("PROXY_COUNT", default=0)

# api
REST_FRAMEWORK = {
    "EXCEPTION_HANDLER": "config.errors.handle",
    "DEFAULT_AUTHENTICATION_CLASSES": ["apps.accounts.authentication.CookieAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_THROTTLE_CLASSES": [
        "apps.accounts.throttles.AnonThrottle",
        "apps.accounts.throttles.UserThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "120/min",
        "user": "600/min",
        "login": "20/min",
        "signup": "10/hour",
        "email": "5/hour",
        "link": "30/hour",
        "upload": "60/hour",
        "assistant": "60/day",
        "lookup": "20/day",
    },
}
DATA_UPLOAD_MAX_MEMORY_SIZE = 1024 * 1024

# login tokens
ACCESS_MINUTES = 10
IDLE_HOURS = 12
SESSION_DAYS = 7
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=ACCESS_MINUTES),
    "REFRESH_TOKEN_LIFETIME": timedelta(hours=IDLE_HOURS),
    "ALGORITHM": "HS256",
    "ISSUER": "apexfleet",
}

# cookies
SECURE_COOKIES = not DEBUG
COOKIE_PREFIX = "__Secure-" if SECURE_COOKIES else ""
SESSION_COOKIE_SECURE = SECURE_COOKIES
SESSION_COOKIE_SAMESITE = "Strict"
CSRF_COOKIE_SECURE = SECURE_COOKIES
CSRF_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = "Strict"
CSRF_TRUSTED_ORIGINS = [FRONTEND_URL]
CSRF_FAILURE_VIEW = "config.views.csrf_failure"

# transport
SECURE_SSL_REDIRECT = SECURE_COOKIES
SECURE_HSTS_SECONDS = 31536000 if SECURE_COOKIES else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_COOKIES
SECURE_HSTS_PRELOAD = SECURE_COOKIES
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
if PROXY_COUNT:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# email
EMAIL_HOST = env("EMAIL_HOST", default="")
BREVO_API_KEY = env("BREVO_API_KEY", default="")
if BREVO_API_KEY:
    EMAIL_BACKEND = "apps.accounts.brevo.BrevoBackend"
elif EMAIL_HOST:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
else:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = True
EMAIL_TIMEOUT = 10
EMAIL_IN_BACKGROUND = True
DEFAULT_FROM_EMAIL = env("EMAIL_FROM", default="apexfleet.ai <no-reply@localhost>")

# private files, never served as static files
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    "private": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
        "OPTIONS": {
            "location": env("FILES_DIR", default=str(BASE_DIR / "media")),
            "file_permissions_mode": 0o600,
            "directory_permissions_mode": 0o700,
        },
    },
}

# lists that can change without touching the database
EXPENSE_CATEGORIES = ["Fuel", "Service", "Repair", "Documents", "Other"]
FUEL_TYPES = ["Petrol", "Diesel", "Hybrid", "Electric", "CNG"]
OWNERSHIP_TYPES = ["Owned", "Financed", "Leased"]
REMINDER_TYPES = ["Service", "Document"]
DOCUMENT_TYPES = ["Registration", "Insurance", "Token tax", "Fitness", "Licence", "Other"]

SHOWROOM_CATEGORIES = ["Rent", "Salaries", "Utilities", "Marketing", "Repairs", "Other"]
STOCK_STATUSES = ["In transit", "In stock", "Reserved"]
IMPORT_CHARGES = {
    "freight": "Freight",
    "insurance": "Insurance",
    "duty": "Customs duty",
    "taxes": "Taxes",
    "port": "Port and clearance",
    "transport": "Transport",
    "other": "Other costs",
}
CURRENCIES = ["JPY", "USD", "GBP", "AED", "PKR"]
PAYMENT_METHODS = ["Bank transfer", "Pay order", "Cash", "Cheque"]

# ai, used from the server only
GEMINI_API_KEY = env("GEMINI_API_KEY", default="")
GEMINI_MODEL = env("GEMINI_MODEL", default="gemini-3.5-flash-lite")
GEMINI_TIMEOUT = env.int("GEMINI_TIMEOUT", default=45)
IMPORT_PAGES = env.list(
    "IMPORT_PAGES",
    default=[
        "https://www.naira.autos/tools/import-duty-calculator-pakistan",
        "https://which.pk/business/guides/car-import-pakistan/",
    ],
)

# region
LANGUAGE_CODE = "en-gb"
TIME_ZONE = "Asia/Karachi"
USE_TZ = True
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# finished pages, made by npm run build
PAGES_DIR = Path(env("PAGES_DIR", default=str(BASE_DIR.parent / "frontend" / "dist")))
if PAGES_DIR.is_dir():
    WHITENOISE_ROOT = PAGES_DIR
WHITENOISE_IMMUTABLE_FILE_TEST = r"^/assets/.+-[\w-]{8}\.\w+$"

# backups
BACKUP_DIR = Path(env("BACKUP_DIR", default=str(BASE_DIR / "backups")))
BACKUP_KEY = env("BACKUP_KEY", default="")
BACKUP_DAILY = env.bool("BACKUP_DAILY", default=not DEBUG)
BACKUPS_KEPT = 14

# logs
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "{asctime} {levelname} {name} {message}", "style": "{"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "loggers": {
        "security": {"handlers": ["console"], "level": "INFO"},
        "axes": {"handlers": ["console"], "level": "WARNING", "propagate": False},
    },
}
