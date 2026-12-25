"""Addresses of the personal owner profile."""

from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.documents.views import DocumentViewSet
from apps.expenses.views import ExpenseViewSet
from apps.reminders.views import ReminderViewSet, SeenView
from apps.reports.views import PersonalRecordsView
from apps.vehicles.views import VehicleViewSet

router = SimpleRouter(use_regex_path=False)
router.register("vehicles", VehicleViewSet, basename="vehicle")
router.register("expenses", ExpenseViewSet, basename="expense")
router.register("reminders", ReminderViewSet, basename="reminder")
router.register("documents", DocumentViewSet, basename="document")

urlpatterns = [
    path("records/", PersonalRecordsView.as_view()),
    path("alerts/seen/", SeenView.as_view()),
    *router.urls,
]
