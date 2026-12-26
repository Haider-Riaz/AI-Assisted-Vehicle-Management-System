"""Addresses of the dealership profile."""

from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.expenses.views import BillViewSet
from apps.importcost.views import ExchangeRateView, ImportDutyView, ImportRatesView
from apps.inventory.views import InventoryViewSet
from apps.reports.views import DealerPdfView, DealerRecordsView
from apps.sales.views import CustomerViewSet, SaleViewSet

router = SimpleRouter(use_regex_path=False)
router.register("inventory", InventoryViewSet, basename="stock")
router.register("customers", CustomerViewSet, basename="customer")
router.register("sales", SaleViewSet, basename="sale")
router.register("expenses", BillViewSet, basename="bill")

urlpatterns = [
    path("records/", DealerRecordsView.as_view()),
    path("reports/<int:year>/<int:month>/", DealerPdfView.as_view()),
    path("import-rates/", ImportRatesView.as_view()),
    path("import-duty/", ImportDutyView.as_view()),
    path("exchange-rate/<str:currency>/", ExchangeRateView.as_view()),
    *router.urls,
]
