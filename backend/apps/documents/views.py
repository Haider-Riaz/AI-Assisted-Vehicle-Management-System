"""Document and file addresses of the API."""

from django.db import transaction
from django.db.models import Sum
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from apps.shared.views import OwnedViewSet

from .models import Document, StoredFile
from .serializers import DocumentSerializer
from .uploads import clean_name, max_size, read_upload

user_quota = 300 * 1024 * 1024


class UploadThrottle(UserRateThrottle):
    """Limit uploads by account."""

    scope = "upload"


class DocumentViewSet(OwnedViewSet):
    """Adds, edits and deletes documents."""

    model = Document
    serializer_class = DocumentSerializer

    def get_queryset(self):
        return super().get_queryset().select_related("file")

    @transaction.atomic
    def perform_destroy(self, document):
        file = document.file
        document.delete()
        file.delete()


class UploadView(APIView):
    """Receives one file."""

    parser_classes = [MultiPartParser]
    throttle_classes = [UploadThrottle]

    def post(self, request):
        # refuse before reading the body
        if int(request.META.get("CONTENT_LENGTH") or 0) > max_size + 100_000:
            raise serializers.ValidationError({"file": "Choose a file of 5 MB or less"})
        upload = request.FILES.get("file")
        if not upload:
            raise serializers.ValidationError({"file": "Choose a file to upload"})
        used = StoredFile.objects.filter(owner=request.user).aggregate(sum=Sum("size"))["sum"] or 0
        if used + upload.size > user_quota:
            raise serializers.ValidationError({"file": "Your 300 MB of file space is full"})
        try:
            content, kind = read_upload(upload)
        except serializers.ValidationError as error:
            raise serializers.ValidationError({"file": error.detail}) from error
        content.name = "upload"
        file = StoredFile.objects.create(
            owner=request.user,
            content=content,
            name=clean_name(upload.name),
            type=kind,
            size=content.size,
        )
        return Response({"id": file.pk, "name": file.name, "type": kind}, status=201)


class FileView(APIView):
    """Sends a file to its owner only."""

    def get(self, request, pk):
        file = get_object_or_404(StoredFile, pk=pk, owner=request.user)
        return FileResponse(
            file.content.open("rb"), as_attachment=True, filename=file.name, content_type=file.type
        )
