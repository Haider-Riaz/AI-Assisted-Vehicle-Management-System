"""Address map."""

from django.urls import path, re_path

from . import views

urlpatterns = [
    path("api/health/", views.health),
    re_path(r"^(?!api/|static/|assets/).*$", views.page),
]

handler404 = "config.views.not_found"
handler500 = "config.views.server_error"
