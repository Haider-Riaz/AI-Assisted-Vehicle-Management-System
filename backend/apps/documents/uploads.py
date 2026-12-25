"""Checks uploads by their content, not by their name."""

import io
import unicodedata
import warnings

from django.core.files.base import ContentFile
from PIL import Image, ImageOps
from rest_framework import serializers

max_size = 5 * 1024 * 1024
max_pixels = 50_000_000
wrong_type = "Choose a JPG, PNG or PDF file"
damaged = "This file is damaged. Try another one"


def clean_name(name):
    """Keep a readable file name without paths or hidden characters."""
    base = name.replace("\\", "/").rsplit("/", 1)[-1]
    text = "".join(char for char in base if unicodedata.category(char)[0] != "C").strip()
    return text[-120:] or "file"


def clean_image(raw, kind):
    """Redraw an image, which drops its location data and anything hidden in it."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            image = Image.open(io.BytesIO(raw), formats=[kind])
            if image.width * image.height > max_pixels:
                raise serializers.ValidationError("Choose a photo of 50 megapixels or less")
            image = ImageOps.exif_transpose(image)
            if kind == "JPEG" and image.mode != "RGB":
                image = image.convert("RGB")
            image.info = {}
            result = io.BytesIO()
            options = {"quality": 90} if kind == "JPEG" else {"optimize": False}
            image.save(result, format=kind, **options)
    except serializers.ValidationError:
        raise
    except Exception as error:
        raise serializers.ValidationError(damaged) from error
    return result.getvalue()


def read_upload(upload):
    """Return the safe content and type of an upload, or explain the problem."""
    if upload.size > max_size:
        raise serializers.ValidationError("Choose a file of 5 MB or less")
    raw = upload.read()
    if raw.startswith(b"\xff\xd8\xff"):
        return ContentFile(clean_image(raw, "JPEG")), "image/jpeg"
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return ContentFile(clean_image(raw, "PNG")), "image/png"
    if raw.startswith(b"%PDF-"):
        if b"%%EOF" not in raw[-2048:]:
            raise serializers.ValidationError(damaged)
        return ContentFile(raw), "application/pdf"
    raise serializers.ValidationError(wrong_type)
