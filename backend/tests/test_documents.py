"""Document and upload tests (FR12)."""

import io
from datetime import timedelta
from pathlib import Path

import pytest
from django.core.management import call_command
from django.utils import timezone
from PIL import Image

from apps.documents.models import Document, StoredFile
from apps.documents.uploads import clean_name

from .conftest import pdf

today = timezone.localdate()


def picture(kind="JPEG", size=(40, 30), **options):
    """Return a small picture."""
    result = io.BytesIO()
    Image.new("RGB", size, "blue").save(result, kind, **options)
    return result.getvalue()


def on_disk(settings):
    """List stored files."""
    folder = Path(settings.STORAGES["private"]["OPTIONS"]["location"])
    return {path.name for path in folder.rglob("*") if path.is_file()}


# uploads
@pytest.mark.parametrize(
    "content, kind",
    [(pdf, "application/pdf"), (picture(), "image/jpeg"), (picture("PNG"), "image/png")],
)
def test_upload_and_open(owner, content, kind):
    """T-DOC-01"""
    file = owner.upload(content, "scan.xyz").json()
    assert file["type"] == kind
    reply = owner.call("get", f"files/{file['id']}/")
    assert reply["Content-Type"] == kind
    assert reply["Content-Disposition"].startswith("attachment")
    assert reply["X-Content-Type-Options"] == "nosniff"
    assert b"".join(reply.streaming_content)


@pytest.mark.parametrize(
    "content",
    [
        b"",
        b"MZ\x90 program",
        b"<script>alert(1)</script>",
        b"<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>",
        b"GIF89a....",
        b"\xff\xd8\xff not really a photo",
        b"%PDF-1.4 cut off",
        picture()[:200],
    ],
)
def test_upload_rejects(owner, content):
    """T-DOC-02"""
    reply = owner.upload(content, "photo.jpg")
    assert reply.status_code == 400
    assert "file" in reply.json()
    assert not StoredFile.objects.exists()


@pytest.mark.parametrize("extra, code", [(0, 201), (1, 400), (200_000, 400)])
def test_size_boundary(owner, extra, code):
    """T-DOC-03"""
    content = b"%PDF-" + b"0" * (5 * 1024 * 1024 - 10 + extra) + b"%%EOF"
    assert owner.upload(content).status_code == code


def test_huge_dimensions_are_refused(owner):
    """T-DOC-04"""
    bomb = picture("PNG", (9000, 9000))
    assert len(bomb) < 5 * 1024 * 1024
    assert owner.upload(bomb).status_code == 400


def test_photo_location_is_removed(owner):
    """T-DOC-05"""
    exif = Image.Exif()
    exif[0x010F] = "SecretCamera"
    file = owner.upload(picture(exif=exif) + b"<?php hidden ?>", "a.jpg").json()
    stored = StoredFile.objects.get(pk=file["id"]).content.read()
    assert b"SecretCamera" not in stored
    assert b"hidden" not in stored


@pytest.mark.parametrize(
    "name, clean",
    [
        ("../../etc/passwd", "passwd"),
        ("C:\\Users\\me\\bill.pdf", "bill.pdf"),
        ("a\r\nSet-Cookie: x.pdf", "aSet-Cookie: x.pdf"),
        ("\u202egpj.exe", "gpj.exe"),
        ("", "file"),
        ("x" * 200 + ".pdf", "x" * 116 + ".pdf"),
    ],
)
def test_file_names(name, clean):
    """T-DOC-06"""
    assert clean_name(name) == clean


def test_full_quota(owner, monkeypatch):
    """T-DOC-07"""
    monkeypatch.setattr("apps.documents.views.user_quota", len(pdf) * 2)
    assert [owner.upload().status_code for _ in range(3)] == [201, 201, 400]


# documents
def test_add_with_reminder(owner, car):
    """T-DOC-08"""
    expires = str(today + timedelta(days=200))
    file = owner.upload().json()["id"]
    owner.add("documents", car=car["id"], expires=expires, file=file, remind=True)
    (reminder,) = owner.records()["reminders"]
    assert (reminder["title"], reminder["date"], reminder["lead_days"]) == (
        "Renew insurance",
        expires,
        30,
    )


def test_replace_and_delete_remove_old_files(owner, settings, django_capture_on_commit_callbacks):
    """T-DOC-09"""
    before = on_disk(settings)
    first, second = owner.upload().json()["id"], owner.upload().json()["id"]
    row = owner.add("documents", file=first)
    with django_capture_on_commit_callbacks(execute=True):
        assert owner.edit("documents", row["id"], file=second).json()["file"]["id"] == second
    assert len(on_disk(settings) - before) == 1
    with django_capture_on_commit_callbacks(execute=True):
        owner.call("delete", f"personal/documents/{row['id']}/")
    assert on_disk(settings) == before


@pytest.mark.parametrize(
    "data, field",
    [
        ({"title": ""}, "title"),
        ({"type": "Novel"}, "type"),
        ({"issued": str(today + timedelta(days=1))}, "issued"),
        ({"issued": "2026-01-02", "expires": "2026-01-02"}, "expires"),
        ({"file": None}, "file"),
    ],
)
def test_rejects(owner, data, field):
    """T-DOC-10"""
    file = owner.upload().json()["id"]
    reply = owner.try_add("documents", **{"file": file, **data})
    assert reply.status_code == 400
    assert field in reply.json()
    assert not Document.objects.exists()


def test_one_file_belongs_to_one_record(owner, car):
    """T-DOC-11"""
    file = owner.upload().json()["id"]
    row = owner.add("documents", file=file)
    assert "file" in owner.try_add("documents", file=file).json()
    assert "receipt" in owner.try_add("expenses", car=car["id"], receipt=file).json()
    assert owner.edit("documents", row["id"], file=file, title="Same file").status_code == 200


def test_unused_uploads_are_cleaned(owner, capsys):
    """T-DOC-12"""
    kept, recent, unused = (owner.upload().json()["id"] for _ in range(3))
    owner.add("documents", file=kept)
    StoredFile.objects.exclude(pk=recent).update(created_at=timezone.now() - timedelta(days=2))
    call_command("clean_files")
    assert {str(file.pk) for file in StoredFile.objects.all()} == {kept, recent}
