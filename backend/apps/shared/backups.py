"""Backups of the database and the uploaded files (NFR5).

Each backup is a folder with two files. With BACKUP_KEY set they are
encrypted, so a stolen copy cannot be read (NFR2).
"""

import io
import os
import re
import shutil
import subprocess  # nosec B404
import zipfile
from datetime import timedelta
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.db import connection
from django.utils import timezone

stamp = "%Y-%m-%d_%H-%M-%S"
stored_name = re.compile(r"[0-9a-f]{2}/[0-9a-f]{32}")


class BackupError(Exception):
    """A backup or restore that did not work."""


def run_tool(tool, *options, data=None):
    """Run a PostgreSQL tool and return its output, keeping the password out of the command."""
    database = settings.DATABASES["default"]
    program = shutil.which(tool)
    if not program:
        raise BackupError(f"{tool} was not found. Add the PostgreSQL bin folder to PATH")
    place = ["-h", database["HOST"], "-p", str(database["PORT"]), "-U", database["USER"]]
    result = subprocess.run(  # nosec B603
        [program, *place, "-d", connection.settings_dict["NAME"], *options],
        input=data,
        capture_output=True,
        env={**os.environ, "PGPASSWORD": database["PASSWORD"]},
        check=False,
    )
    if result.returncode:
        raise BackupError(result.stderr.decode(errors="replace").strip()[-400:])
    return result.stdout


def files_folder():
    """Return the folder of the uploaded files."""
    return Path(settings.STORAGES["private"]["OPTIONS"]["location"])


def zip_files():
    """Pack every uploaded file."""
    result, folder = io.BytesIO(), files_folder()
    with zipfile.ZipFile(result, "w", zipfile.ZIP_DEFLATED) as pack:
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                pack.write(path, path.relative_to(folder).as_posix())
    return result.getvalue()


def list_backups():
    """Return the finished backups, oldest first."""
    if not settings.BACKUP_DIR.is_dir():
        return []
    return sorted(path for path in settings.BACKUP_DIR.iterdir() if (path / "done").is_file())


def is_due():
    """Tell whether the newest backup is older than a day."""
    newest = list_backups()[-1:]
    if not newest:
        return True
    made = timezone.datetime.strptime(newest[0].name, stamp)
    return timezone.localtime().replace(tzinfo=None) - made > timedelta(hours=23)


def make_backup():
    """Save a new backup and drop the oldest ones. Return its folder."""
    parts = {
        "database.dump": run_tool("pg_dump", "--format=custom", "--no-owner", "--no-privileges"),
        "files.zip": zip_files(),
    }
    folder = settings.BACKUP_DIR / timezone.localtime().strftime(stamp)
    folder.mkdir(parents=True, mode=0o700)
    for name, content in parts.items():
        if settings.BACKUP_KEY:
            name, content = f"{name}.enc", Fernet(settings.BACKUP_KEY).encrypt(content)
        path = folder / name
        path.write_bytes(content)
        path.chmod(0o600)
    (folder / "done").touch()
    for old in list_backups()[: -settings.BACKUPS_KEPT]:
        shutil.rmtree(old)
    return folder


def read_part(folder, name):
    """Read one file of a backup, decrypting it when needed."""
    locked = folder / f"{name}.enc"
    if not locked.is_file():
        return (folder / name).read_bytes()
    if not settings.BACKUP_KEY:
        raise BackupError("This backup is encrypted. Set BACKUP_KEY first")
    try:
        return Fernet(settings.BACKUP_KEY).decrypt(locked.read_bytes())
    except InvalidToken as error:
        raise BackupError("BACKUP_KEY does not fit this backup, or the file is damaged") from error


def restore_backup(name):
    """Bring back the database, all or nothing, and any missing files."""
    folder = next((path for path in list_backups() if path.name == name), None)
    if not folder:
        raise BackupError("There is no finished backup with that name")
    dump, pack = read_part(folder, "database.dump"), read_part(folder, "files.zip")
    connection.close()
    options = ["--clean", "--if-exists", "--no-owner", "--no-privileges", "--single-transaction"]
    run_tool("pg_restore", *options, data=dump)
    target = files_folder()
    with zipfile.ZipFile(io.BytesIO(pack)) as files:
        for item in files.namelist():
            if stored_name.fullmatch(item):
                path = target / item
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(files.read(item))
