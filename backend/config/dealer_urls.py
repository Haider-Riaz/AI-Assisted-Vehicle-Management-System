"""Addresses of the dealership profile."""

from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.inventory.views import InventoryViewSet
from apps.reports.views import DealerRecordsView

router = SimpleRouter(use_regex_path=False)
router.register("inventory", InventoryViewSet, basename="stock")

urlpatterns = [
    path("records/", DealerRecordsView.as_view()),
    *router.urls,
]
