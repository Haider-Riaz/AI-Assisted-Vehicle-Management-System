"""Rate addresses of the API."""

from django.conf import settings
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from apps.accounts.permissions import IsDealer

from .rates import DutySerializer, LookupSerializer, calculate_duty, exchange_rate, find_rates


class LookupThrottle(UserRateThrottle):
    """Limit lookups by account."""

    scope = "lookup"


class ImportRatesView(APIView):
    """Finds duty and tax rates for a kind of car. Nothing is saved."""

    permission_classes = [IsDealer]
    throttle_classes = [LookupThrottle]

    def post(self, request):
        serializer = LookupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(find_rates(**serializer.validated_data))


class ImportDutyView(APIView):
    """Turns rates, found or typed in, into duty and taxes."""

    permission_classes = [IsDealer]

    def post(self, request):
        serializer = DutySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(calculate_duty(**serializer.validated_data))


class ExchangeRateView(APIView):
    """Returns today's rate of a currency."""

    permission_classes = [IsDealer]

    def get(self, request, currency):
        if currency not in settings.CURRENCIES or currency == "PKR":
            return Response({"detail": "Not found"}, status=404)
        return Response(exchange_rate(currency))
