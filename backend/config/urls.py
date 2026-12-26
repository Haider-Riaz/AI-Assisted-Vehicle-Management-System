"""Address map."""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path

from apps.assistant.views import AssistantView
from apps.documents.views import FileView, UploadView

from . import views

urlpatterns = [
    path(settings.ADMIN_PATH, admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/personal/", include("config.personal_urls")),
    path("api/dealer/", include("config.dealer_urls")),
    path("api/assistant/", AssistantView.as_view()),
    path("api/files/", UploadView.as_view()),
    path("api/files/<uuid:pk>/", FileView.as_view()),
    path("api/health/", views.health),
    re_path(r"^(?!api/|static/|assets/).*$", views.page),
]

handler404 = "config.views.not_found"
handler500 = "config.views.server_error"
