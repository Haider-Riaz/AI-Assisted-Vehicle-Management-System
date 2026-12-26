"""Backup and recovery tests (NFR2, NFR5)."""

import shutil
from pathlib import Path

import pytest
from cryptography.fernet import Fernet
from django.core.management import CommandError, call_command

from apps.accounts.models import User
from apps.shared import backups

needs_tools = pytest.mark.skipif(not shutil.which("pg_dump"), reason="PostgreSQL tools missing")


@pytest.fixture
def place(settings, tmp_path):
    """Use empty folders for backups and files."""
    settings.BACKUP_DIR = tmp_path / "backups"
    settings.BACKUP_KEY = Fernet.generate_key().decode()
    options = {**settings.STORAGES["private"]["OPTIONS"], "location": str(tmp_path / "files")}
    settings.STORAGES = {
        **settings.STORAGES,
        "private": {**settings.STORAGES["private"], "OPTIONS": options},
    }
    return tmp_path


@pytest.fixture
def quick(place, monkeypatch):
    """Skip the database tools."""
    monkeypatch.setattr(backups, "run_tool", lambda *options, data=None: b"dump")
    return place


def add_file(place, name="ab/" + "c" * 32, content=b"receipt"):
    """Store a file as the app does."""
    path = Path(place / "files" / name)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
    return path


@needs_tools
@pytest.mark.django_db(transaction=True, serialized_rollback=True)
def test_backup_and_recovery(place):
    """T-BAK-01"""
    User.objects.create_user("kept@example.com", "Karachi-Road-2026", name="Kept")
    file = add_file(place)
    call_command("backup")
    (folder,) = backups.list_backups()
    User.objects.all().delete()
    User.objects.create_user("later@example.com", "Karachi-Road-2026", name="Later")
    file.unlink()
    call_command("restore", folder.name, "--yes")
    assert [user.email for user in User.objects.all()] == ["kept@example.com"]
    assert file.read_bytes() == b"receipt"


def test_backup_is_encrypted(quick):
    """T-BAK-02"""
    add_file(quick)
    folder = backups.make_backup()
    assert sorted(path.name for path in folder.iterdir()) == [
        "database.dump.enc",
        "done",
        "files.zip.enc",
    ]
    assert b"receipt" not in (folder / "files.zip.enc").read_bytes()
    assert b"dump" not in (folder / "database.dump.enc").read_bytes()


@pytest.mark.parametrize("key", ["", Fernet.generate_key().decode()])
def test_restore_needs_the_right_key(quick, settings, key):
    """T-BAK-03"""
    folder = backups.make_backup()
    settings.BACKUP_KEY = key
    with pytest.raises(CommandError, match="BACKUP_KEY"):
        call_command("restore", folder.name, "--yes")


def test_restore_asks_first(quick, monkeypatch):
    """T-BAK-04"""
    folder = backups.make_backup()
    monkeypatch.setattr("builtins.input", lambda text: "yes")
    with pytest.raises(CommandError, match="Nothing was changed"):
        call_command("restore", folder.name)


@pytest.mark.parametrize("name", ["missing", "..", "../../etc"])
def test_unknown_backups_are_refused(quick, name):
    """T-BAK-05"""
    backups.make_backup()
    with pytest.raises(CommandError, match="no finished backup"):
        call_command("restore", name, "--yes")


def test_oldest_backups_are_dropped(quick, settings):
    """T-BAK-06"""
    settings.BACKUPS_KEPT = 2
    for day in (1, 2, 3):
        folder = settings.BACKUP_DIR / f"2026-01-0{day}_03-00-00"
        folder.mkdir(parents=True)
        (folder / "done").touch()
    assert backups.is_due()
    newest = backups.make_backup()
    assert [path.name for path in backups.list_backups()] == ["2026-01-03_03-00-00", newest.name]
    assert not backups.is_due()


def test_strange_file_names_are_not_unpacked(quick, monkeypatch):
    """T-BAK-07"""
    good, bad = add_file(quick), add_file(quick, "evil.sh")
    folder = backups.make_backup()
    good.unlink()
    bad.unlink()
    monkeypatch.setattr(backups.connection, "close", lambda: None)
    backups.restore_backup(folder.name)
    assert good.is_file()
    assert not bad.is_file()


def test_missing_tools_are_explained(place, monkeypatch):
    """T-BAK-08"""
    monkeypatch.setattr(shutil, "which", lambda name: None)
    with pytest.raises(CommandError, match="Add the PostgreSQL bin folder"):
        call_command("backup")


def test_daily_job_makes_one_backup_a_day(quick, settings, db):
    """T-BAK-09"""
    settings.BACKUP_DAILY = True
    call_command("daily_jobs")
    call_command("daily_jobs")
    assert len(backups.list_backups()) == 1


def test_failed_backup_does_not_stop_the_daily_job(place, settings, db, monkeypatch, capsys):
    """T-BAK-10"""
    settings.BACKUP_DAILY = True
    monkeypatch.setattr(shutil, "which", lambda name: None)
    call_command("daily_jobs")
    assert "Backup failed" in capsys.readouterr().err


def test_extra_modes(quick, capsys):
    """T-BAK-11"""
    folder = backups.make_backup()
    call_command("backup", "--list")
    call_command("backup", "--new-key")
    output = capsys.readouterr().out.split()
    assert output[0] == folder.name
    Fernet(output[1].removeprefix("BACKUP_KEY="))


def test_damaged_backup_is_refused(quick):
    """T-BAK-12"""
    folder = backups.make_backup()
    path = folder / "database.dump.enc"
    path.write_bytes(path.read_bytes()[:-8])
    with pytest.raises(CommandError, match="damaged"):
        call_command("restore", folder.name, "--yes")


def test_unfinished_backup_is_not_used(quick):
    """T-BAK-13"""
    folder = backups.make_backup()
    (folder / "done").unlink()
    assert backups.list_backups() == []
    assert backups.is_due()
    with pytest.raises(CommandError, match="no finished backup"):
        call_command("restore", folder.name, "--yes")
