"""Tests of how the finished pages are sent (NFR1)."""

import pytest


@pytest.fixture
def pages(settings, tmp_path):
    """Use a small stand-in for the finished pages."""
    (tmp_path / "index.html").write_text("<title>apexfleet.ai</title>")
    settings.PAGES_DIR = tmp_path


@pytest.mark.parametrize("path", ["/", "/login", "/dealer/sales", "/not/a/page"])
def test_every_page_address_opens_the_app(client, pages, path):
    """T-PAG-01"""
    reply = client.get(path)
    assert b"apexfleet.ai" in b"".join(reply.streaming_content)
    policy = reply["Content-Security-Policy"]
    assert "script-src 'self'" in policy
    assert "unsafe" not in policy
    assert reply["X-Frame-Options"] == "DENY"


@pytest.mark.parametrize("path", ["/api/unknown/", "/assets/missing.js"])
def test_missing_addresses_are_not_pages(client, pages, path):
    """T-PAG-02"""
    assert client.get(path).status_code == 404


def test_pages_only_answer_reading(client, pages):
    """T-PAG-03"""
    assert client.post("/login").status_code == 405


def test_pages_that_were_not_built(client, settings, tmp_path):
    """T-PAG-04"""
    settings.PAGES_DIR = tmp_path / "missing"
    assert client.get("/").status_code == 404


def test_health(client, db):
    """T-PAG-05"""
    assert client.get("/api/health/").json() == {"status": "ok"}
