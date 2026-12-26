# apexfleet.ai

AI-assisted vehicle management for car owners and dealerships. Developed by Apex Forge for M35376.

## Team

| Member | Part |
| --- | --- |
| Muhammad Haider Riaz (leader) | Setup, accounts, security, shared design, documentation |
| Muhammad Rafey Waseem | Profile, vehicles, reminders |
| Muhammad Farzam Haider | Documents, landed cost, inventory |
| Mahnoor Fatima | Import costs, expenses, personal dashboard |
| Shahzeen Shaukat | Sales, reports, dealership dashboard |
| Jannat Iqbal | Assistant, rate lookup, backups, browser tests |

## Built with

- front end: React, Vite, Tailwind CSS
- back end: Python 3.12, Django, Django REST Framework
- database: PostgreSQL
- AI: Gemini API (server side only)

## First setup (Windows)

```
cd backend
py -3.12 -m venv venv
venv\Scripts\python -m pip install -r requirements-dev.txt
venv\Scripts\python setup_local.py
cd ..\frontend
npm install
```

`setup_local.py` asks for your own PostgreSQL password once. It creates the database, the tables and a private `.env` file. Never commit `.env`.

## Run

Use two terminals.

```
cd backend
venv\Scripts\python manage.py runserver
```

```
cd frontend
npm run dev
```

Open http://localhost:5173 and create an account. The confirmation email is printed in the back end terminal.

After getting new changes, run `venv\Scripts\python -m pip install -r requirements-dev.txt` and `venv\Scripts\python setup_local.py` in `backend`. It keeps your data.

## Email

Set `BREVO_API_KEY` and `EMAIL_FROM` in `backend/.env`, then test it with `venv\Scripts\python manage.py check_email you@example.com`. Brevo is used over the web, so blocked mail ports do not matter. `EMAIL_HOST` can be used for another mail server instead.

## Daily job

`venv\Scripts\python manage.py daily_jobs` emails due reminders, tries failed emails again, removes old files and sign-in records, and makes one backup a day on the server. Schedule it once an hour on the server. It never sends the same reminder twice.

## Assistant and rate lookup

1. Create a free key at https://aistudio.google.com/apikey
2. Add `GEMINI_API_KEY=your-key` to `backend/.env`
3. Check it with `venv\Scripts\python manage.py check_ai`

The model is set by `GEMINI_MODEL`, the pages used for import duty by `IMPORT_PAGES`.
On Google's free plan, requests may be used to improve Google products. Names, phone numbers, email addresses, plates and chassis numbers are removed before anything is sent. Google asks for a paid plan before an app is offered to users in the UK, Switzerland or the EEA.

## Finished app

```
cd frontend
npm run build
cd ..\backend
venv\Scripts\python serve.py
```

This runs everything on http://localhost:8000, where the app can be installed from the browser's menu. Stop `runserver` first, because it uses the same port.

## Backups

`venv\Scripts\python manage.py backup` saves the database and all files. See `docs/operations.md` for restoring and encryption.

## Tests

```
cd backend
venv\Scripts\python -m pytest --cov
cd ..\frontend
npm test
```

Browser tests, the speed test and all reports are described in `docs/testing.md`. The test plan is in `docs/test-plan.md`, and `docs/traceability.md` links every requirement to its tests. GitHub runs the same tests on every push.

## Documentation

The user guide is in `docs/user-guide.md`. To make the technical documentation from the code:

```
cd backend
venv\Scripts\python -m sphinx -b html ../docs ../docs/_build/html
```

Then open `docs/_build/html/index.html`.

## Folders

```
frontend/   react app
backend/    django api
e2e/        browser tests
docs/       user guide, technical documentation and test plan
```

## How it was built

The team specified and designed the system in coursework 1. We first built the app together in a private repository on one shared laptop, and then added it here part by part. The code was written with the help of Claude, an AI assistant by Anthropic. The team directed, ran and checked it.
