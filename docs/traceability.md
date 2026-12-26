# Traceability

Each requirement of coursework 1, where it is built and which tests prove it.

## Functional requirements

| ID | Requirement | User requirement | Component | Tests |
| --- | --- | --- | --- | --- |
| FR1 | Register, log in, choose a profile | All | accounts | T-ACC, T-PRO, T-E2E-01 to 04 |
| FR2 | Store vehicle details | UR1 | vehicles | T-VEH, T-E2E-10 |
| FR3 | Record expenses with a receipt | UR2 | expenses, documents | T-EXP-01 to 04, 06 to 11, T-E2E-10 |
| FR4 | Monthly and yearly expenses by category | UR3 | expenses, reports | T-EXP-05, T-WEB-60, 83, 86 |
| FR5 | Service and document reminders | UR4 | reminders | T-REM, T-ALR, T-DOC-08 |
| FR6 | Inventory with origin and status | UR6 | inventory | T-INV, T-E2E-20 |
| FR7 | Sales, customers, deposits, payments, balances | UR7, UR8 | sales | T-SAL, T-PAY, T-CUS, T-E2E-20, 21 |
| FR8 | Landed cost with each part | UR9 | importcost | T-IMP, T-RAT-01, 02, T-WEB-41, 80 |
| FR9 | Profit, receivables, payables | UR8, UR9, UR10 | reports, sales | T-RPT-01, 02, T-SAL-11, T-WEB-92 |
| FR10 | Search, filters and downloads | UR10 | reports, front end | T-RPT-03, 04, T-WEB-60, T-E2E-20 |
| FR11 | AI answers from own data, names its records and what is missing | UR5, UR10 | assistant | T-AI, T-WEB-50 to 54, T-E2E-22 |
| FR12 | Upload and attach documents | UR2 | documents | T-DOC, T-EXP-10, T-E2E-10 |
| FR13 (new) | On-road price estimate with published rates | UR11 (new) | importcost | T-RAT, T-WEB-47, 96, 97 |
| FR14 (new) | Install the app on a computer or phone | UR12 (new) | front end | T-E2E-31 |

## Non-functional requirements

| ID | Requirement | How it is met | Tests |
| --- | --- | --- | --- |
| NFR1 Security | Login and role based access | See [security](security.md) | T-SEC, T-PRI, T-PAG |
| NFR2 Privacy | HTTPS, protected storage and backups | HTTPS enforced outside development, private files, encrypted backups | T-SEC-20, T-DOC-05, T-AI-07 to 09, T-BAK-02 |
| NFR3 Performance | 3 seconds for normal use | One query set for each page, indexes | Speed test, T-RPT-05 |
| NFR4 Accuracy | Documented formulas, visible parts, corrections | Exact decimals, formulas in [architecture](architecture.md) | T-EXP-05, T-IMP-01, 02, T-RPT-01, T-SAL-10 |
| NFR5 Reliability | Confirmed records, backups, recovery | All or nothing saves, daily backups, restore command | T-SAL-08, T-EXP-11, T-BAK |
| NFR6 Maintainability | Configurable lists | Categories, statuses and charges in `config/settings.py` | T-IMP-04, T-EXP-04 |
| NFR7 Usability | Clear forms, desktop and phone | Messages at the field, layouts from 390 pixels, WCAG 2.1 AA checks | T-E2E-30, 40 to 43, T-WEB-05 |

## Use cases

| ID | Use case | Tests |
| --- | --- | --- |
| UC1 | Log an expense | T-EXP, T-E2E-10, 12 |
| UC2 | Get a reminder | T-REM, T-ALR |
| UC3 | Add a car to inventory | T-INV |
| UC4 | Calculate landed cost | T-IMP, T-E2E-20 |
| UC5 | Record a sale | T-SAL, T-PAY, T-E2E-20, 21 |
| UC6 | Ask the AI | T-AI, T-E2E-22 |
| UC7 (new) | Look up import rates | T-RAT, T-WEB-47 |
