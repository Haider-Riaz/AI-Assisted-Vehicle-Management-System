"""Everything a dashboard needs in one reply."""

from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsPersonalOwner
from apps.vehicles.views import VehicleViewSet


class RecordsView(APIView):
    """Reads each part through the same owner filter as its own address."""

    parts = {}

    def rows(self, name):
        """Return the user's own records of one kind."""
        return self.parts[name](request=self.request, kwargs={}).get_queryset()

    def read(self):
        """Return every kind of record, loaded once."""
        return {name: list(self.rows(name)) for name in self.parts}

    def send(self, records):
        """Turn records into the shape the pages use."""
        context = {"request": self.request}
        return {
            name: self.parts[name].serializer_class(rows, many=True, context=context).data
            for name, rows in records.items()
        }


class PersonalRecordsView(RecordsView):
    """Returns the records of a personal owner."""

    permission_classes = [IsPersonalOwner]
    parts = {
        "cars": VehicleViewSet,
    }

    def get(self, request):
        return Response(self.send(self.read()))
