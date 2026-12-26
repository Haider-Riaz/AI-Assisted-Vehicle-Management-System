# Architecture

Three tiers, as designed in coursework 1.

| Tier | Built with | Task |
| --- | --- | --- |
| Presentation | React, Tailwind CSS | Pages, forms and charts. Shows figures, never decides them |
| Application | Django, Django REST Framework | One app for each component, all rules and all calculations |
| Data | PostgreSQL, private file folder | Records and uploads |

The server alone talks to the outside services: Gemini, Brevo and the exchange rate service.

## A request

1. The page sends a request with the login cookie and a forgery token.
2. The server finds the open login session, checks the role and reads **only rows that belong to that user**.
3. A serializer checks every value. Errors go back with the name of the field.
4. Changes that belong together are saved together or not at all.
5. The page loads its records again, so it always shows what is stored.

## Addresses

| Address | Component |
| --- | --- |
| `/api/auth/` | Accounts, login, profile |
| `/api/personal/records/` | Everything a personal owner's pages need |
| `/api/personal/vehicles/`, `expenses/`, `reminders/`, `documents/`, `alerts/seen/` | Personal records |
| `/api/dealer/records/` | Everything a dealership's pages need |
| `/api/dealer/inventory/`, `customers/`, `sales/`, `expenses/` | Dealership records |
| `/api/dealer/import-rates/`, `import-duty/`, `exchange-rate/` | Import cost help |
| `/api/dealer/reports/<year>/<month>/` | Monthly PDF |
| `/api/files/` | Uploads and downloads |
| `/api/assistant/` | Questions to the AI |
| `/api/health/` | For monitoring |

## Formulas

| Figure | Formula |
| --- | --- |
| Landed cost | price × exchange rate + freight + insurance + duty + taxes + port + transport + other |
| Duty | (price + freight + insurance) × 1.01 × (customs + additional customs + regulatory duty) |
| Profit of a sale | sale price − landed cost − showroom expenses of that car |
| Balance of a sale | sale price − payments |
| Gross profit of a month | sales − cost of the cars sold |
| Net profit of a month | gross profit − showroom expenses |

## Changes since coursework 1

| Coursework 1 | Now | Reason |
| --- | --- | --- |
| OpenAI | Gemini | Free allowance |
| AI writes adverts | Left out | On-road price estimate was more useful to showroom owners |
| User approves AI changes | AI cannot change anything | Safer and simpler |
| Chart.js | Own SVG charts | Accessible and smaller |
| SMTP email | Brevo over the web | The network blocked mail ports |
| django-crontab | One command, scheduled hourly | Works on Windows and Linux |
| One role per account | One account can hold both profiles | A showroom owner has a car too |
| Website | Can also be installed | Quicker to open on phones |
