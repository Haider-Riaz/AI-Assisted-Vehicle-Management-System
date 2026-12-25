"""Reminder addresses of the API."""

from django.db import transaction
from django.utils import timezone
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsPersonalOwner
from apps.shared.views import OwnedViewSet

from .models import Alert, Reminder
from .serializers import ReminderSerializer


class ReminderViewSet(OwnedViewSet):
    """Sets, edits, snoozes and finishes reminders."""

    model = Reminder
    serializer_class = ReminderSerializer

    def step(self, allowed, change):
        """Apply one change to a locked reminder."""
        with transaction.atomic():
            rows = self.get_queryset().select_for_update()
            reminder = rows.filter(pk=self.kwargs["pk"]).first()
            if not reminder:
                return Response({"detail": "Not found"}, status=404)
            if not allowed(reminder):
                return Response({"detail": "This reminder has already changed"}, status=400)
            change(reminder)
        return Response(self.get_serializer(reminder).data)

    @action(detail=True, methods=["post"])
    def done(self, request, pk):
        """Mark as done today."""
        today = timezone.localdate()
        return self.step(
            lambda row: not row.done_on, lambda row: row.finish(today, row.car.mileage)
        )

    @action(detail=True, methods=["post"])
    def snooze(self, request, pk):
        """Move the date by one week."""
        return self.step(lambda row: row.date and not row.done_on, lambda row: row.snooze(7))

    @action(detail=True, methods=["post"])
    def undo(self, request, pk):
        """Take back the last step."""
        return self.step(lambda row: row.previous, lambda row: row.undo())


class SeenView(APIView):
    """Clears the alerts the user has read."""

    permission_classes = [IsPersonalOwner]

    def post(self, request):
        Alert.objects.filter(owner=request.user, seen_at=None).update(seen_at=timezone.now())
        return Response(status=204)
