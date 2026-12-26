# Operations

## Backups

```
venv\Scripts\python manage.py backup
venv\Scripts\python manage.py backup --list
venv\Scripts\python manage.py restore 2026-12-24_03-00-00
```

A backup holds the database and every uploaded file. The newest 14 are kept in `backend/backups`. Set `BACKUP_KEY` to encrypt them (`manage.py backup --new-key` makes one). **Keep a copy of the key somewhere else. Without it, an encrypted backup cannot be opened.** Copy backups to another place as well, because a broken disk takes both.

On the server, `daily_jobs` makes one backup a day by itself.

Backups use `pg_dump` and `pg_restore`. If they are not found, add the `bin` folder of PostgreSQL to `PATH`.
