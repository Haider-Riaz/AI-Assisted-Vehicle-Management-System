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

## Going online

1. Use a server with HTTPS, PostgreSQL and Python 3.12.
2. Build the pages: `npm ci` and `npm run build` in `frontend`.
3. Set `DEBUG=False`, a new `SECRET_KEY`, `ALLOWED_HOSTS`, `FRONTEND_URL` with https, `DB_SSLMODE=require`, `PROXY_COUNT=1` behind one proxy, a private `ADMIN_PATH` and all keys.
4. Give the database user no right to create databases.
5. Run `manage.py migrate`, `createcachetable`, `collectstatic` and `check --deploy`.
6. Start `python serve.py` and run `manage.py daily_jobs` every hour.
7. Keep `FILES_DIR` and `BACKUP_DIR` on a disk that survives restarts.
8. Watch `/api/health/`.

Google asks for a paid Gemini plan before an app is offered to users in the UK, Switzerland or the EEA.
