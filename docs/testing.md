# Testing

| Level | Tool | Place | Needs |
| --- | --- | --- | --- |
| Unit and component, back end | pytest | `backend/tests` | PostgreSQL |
| Unit and component, front end | Vitest | `frontend/tests` | nothing |
| System, in a real browser | Playwright | `e2e/tests` | built front end, PostgreSQL |
| Accessibility | axe in Playwright | `e2e/tests/accessibility.spec.js` | same |
| Performance | Locust | `backend/load` | trial server |
| Security | Bandit, pip-audit, npm audit, gitleaks | GitHub Actions | nothing |

Gemini, Brevo and the exchange rate service are replaced in every test, so tests are free, repeatable and send nothing.

## Run everything

```
cd backend
venv\Scripts\python -m pytest --cov --cov-report=html
cd ..\frontend
npm run lint
npm run coverage
npm run build
cd ..\e2e
npm install
npx playwright install chromium
npm test
```

Reports open from `backend/htmlcov/index.html`, `frontend/coverage/index.html` and `npm run report` in `e2e`.

## Speed test

Terminal 1:

```
cd backend
venv\Scripts\python trial_server.py --users 50
```

Terminal 2:

```
cd backend
venv\Scripts\locust -f load/locustfile.py --headless -u 50 -r 5 -t 60s --only-summary
```

It passes when nothing fails and 95% of every action takes 3 seconds or less, as NFR3 asks. The trial server has its own database, `apexfleet_app_trial`, so real records are not touched.
