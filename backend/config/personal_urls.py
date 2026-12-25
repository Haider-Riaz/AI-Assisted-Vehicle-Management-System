"""Addresses of the personal owner profile."""

from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.reports.views import PersonalRecordsView
from apps.vehicles.views import VehicleViewSet

router = SimpleRouter(use_regex_path=False)
router.register("vehicles", VehicleViewSet, basename="vehicle")

urlpatterns = [
    path("records/", PersonalRecordsView.as_view()),
    *router.urls,
]
