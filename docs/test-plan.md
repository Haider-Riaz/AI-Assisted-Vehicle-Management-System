# Test plan

Each ID matches the name or description of an automated test. `T-ACC`, `T-PRO`, `T-VEH`, `T-EXP`, `T-REM`, `T-ALR`, `T-DOC`, `T-INV`, `T-IMP`, `T-SAL`, `T-PAY`, `T-CUS`, `T-RPT`, `T-BAK`, `T-PRI`, `T-AI`, `T-RAT`, `T-SEC` and `T-PAG` are in `backend/tests`, `T-WEB` is in `frontend/tests`, `T-E2E` is in `e2e/tests`.

## Accounts (FR1)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-ACC-01 | Sign-up | New personal owner | Unused email, strong password | Email sent, login refused until confirmed, then signed in as personal owner | Full sign-up path | Valid |
| T-ACC-02 | Sign-up | New dealership | Role dealer, showroom "Sample Motors" | Signed in as dealer, showroom kept | Dealer path | Valid |
| T-ACC-03 | Sign-up | Missing, malformed and oversized values | Empty or malformed email, 262-character email, blank name, 121-character name, role "admin", dealer without showroom, 11 and 129-character passwords, passwords missing a kind of character | Error on the matching field, no account saved | One case per partition | Invalid |
| T-ACC-04 | Password length | Lower boundary | 12-character password | Accepted | Boundary pair of the 11-character case | Valid |
| T-ACC-05 | Sign-up | Email already registered | Same email in capital letters | Same reply as a new email, owner is warned, password unchanged | Accounts cannot be discovered | Invalid |
| T-ACC-06 | Confirm email | Account prepared by someone else | Attacker's password with the owner's link | Refused | Stops takeover before confirmation | Invalid |
| T-ACC-07 | Confirm email | Repeated input | Same link twice | First works, second refused | One-time link | Invalid |
| T-ACC-08 | Emailed links | Malformed codes | "x", "a.b", ".", 200 zeros | Refused | Broken input | Invalid |
| T-ACC-09 | Login | Different letter case and spaces | " OWNER@Example.com " | Signed in | Email is normalised | Valid |
| T-ACC-10 | Login | Wrong password, unknown email | Two failed logins | Identical replies | Accounts cannot be discovered | Invalid |
| T-ACC-11 | Login | Disabled account | Correct password | Refused | State check | Invalid |
| T-ACC-12 | Login | Administrator | Correct password | Refused on the normal pages | Role check | Invalid |
| T-ACC-13 | Password reset | Valid link | New strong password | Password changed, every browser signed out, link dead | Full reset path | Valid |
| T-ACC-14 | Password reset | Weak password | "weak" | Error on the password field | Rules also apply on reset | Invalid |
| T-ACC-15 | Password reset | Unknown email | Unregistered address | Same reply, no email | Accounts cannot be discovered | Invalid |
| T-ACC-16 | Send link again | Confirmed and waiting accounts | One of each | Only the waiting account is emailed | State check | Valid |
| T-ACC-17 | Email | Component failure | Mail server refuses connection | Sign-up still answers | Deliberate failure | Invalid |

## Profile page (FR1, NFR1)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-PRO-01 | Second profile | Owner adds dealership | Showroom name | Both profiles held, can switch both ways | One email for both profiles | Valid |
| T-PRO-02 | Second profile | Next login | Login after adding | Last used profile opens | State is remembered | Valid |
| T-PRO-03 | Switch profile | Profile not held | Role dealer | Error 403, nothing changes | Access control | Invalid |
| T-PRO-04 | Second profile | Missing, blank, 121-character showroom, profile already held, unknown role | Six requests | Error 400, nothing changes | One case per partition | Invalid |
| T-PRO-05 | Edit details | New name | "New Name" | Saved | Normal use | Valid |
| T-PRO-06 | Edit details | Protected fields | email, is_staff, last_role | Ignored | Raising own rights | Invalid |
| T-PRO-07 | Edit details | Empty and 121-character name, dealer without showroom | Three requests | Error 400 | Boundaries and missing input | Invalid |
| T-PRO-08 | Change email | Free address | New email, password, link | Email moves, other browsers signed out, old address told, link dead | Full path | Valid |
| T-PRO-09 | Change email | Link opened by a stranger | Link with wrong password | Refused | Mistyped address cannot take the account | Invalid |
| T-PRO-10 | Change email | Address of another account | Registered email in capitals | Same reply, no link sent | Accounts cannot be discovered | Invalid |
| T-PRO-11 | Change email | Same, malformed, wrong and empty password | Four requests | Error on the field, no email | One case per partition | Invalid |
| T-PRO-12 | Change email | Address registered while waiting | Valid link | Refused, email unchanged | State change | Invalid |
| T-PRO-13 | Change email | Address of an unconfirmed sign-up | Valid link | Email moves | Nobody can hold an address without proof | Valid |
| T-PRO-14 | Change email | Newer request, newer password | Old links | Refused | Old links are cancelled | Invalid |
| T-PRO-15 | Change email | Boundary of 5 failures | Wrong passwords | Locked at the fifth | Password guessing | Invalid |
| T-PRO-16 | Profile page | Not signed in | Three requests | Error 401 | Access control | Invalid |

## Security and privacy (NFR1, NFR2)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-SEC-01 | Lockout | Boundary of 5 failures | 5 wrong passwords, then the right one | Locked at the fifth, right password also refused | Password guessing | Invalid |
| T-SEC-02 | Lockout | Unknown email | 5 failures | Same behaviour as a real account | Accounts cannot be discovered | Invalid |
| T-SEC-03 | Lockout | Another network | Correct login from a second address | Signed in | Attacker cannot lock the owner out | Valid |
| T-SEC-04 | Rate limit | Boundary of 20 per minute | 21 logins with different emails | Twenty-first refused | Password spraying | Invalid |
| T-SEC-05 | Visitor address | Forged header | X-Forwarded-For | Ignored unless a proxy is configured | Limits cannot be dodged | Invalid |
| T-SEC-06 | Login | SQL injection | `' OR 1=1 --` and similar | Refused, data intact | Injection | Invalid |
| T-SEC-07 | Login | Broken bodies | List, text, null, half a JSON object | Error 400, no crash | Malformed input | Invalid |
| T-SEC-08 | Sign-up | Extra fields | is_staff, is_superuser, is_verified | Ignored | Raising own rights | Invalid |
| T-SEC-09 | Cookies | After login | Login | HttpOnly and SameSite Strict, no token in replies | Token theft | Valid |
| T-SEC-10 | Forged requests | No forgery token | Six POST addresses | Error 403 | CSRF | Invalid |
| T-SEC-11 | Forged requests | Another website | Foreign Origin header | Error 403 | CSRF | Invalid |
| T-SEC-12 | Logout | Copied cookies | Token used after logout | Refused | Session is cancelled on the server | Invalid |
| T-SEC-13 | Renewal | Replayed token | Old renewal token | Whole session closed | Token theft | Invalid |
| T-SEC-14 | Renewal | Two tabs at once | Same token twice within 20 seconds | Both stay signed in | Normal use is not punished | Valid |
| T-SEC-15 | Access token | Changed, unsigned, expired, no session | Altered cookies | Not signed in | Forged tokens | Invalid |
| T-SEC-16 | Session | Older than 7 days | Expired session | Signed out | Time limit | Invalid |
| T-SEC-17 | Session | Account switched off | Request after disabling | Signed out at once | State change | Invalid |
| T-SEC-18 | Roles | Owner, dealer, unconfirmed | Both access rules | Each passes only its own, unconfirmed passes none | Access control | Valid and invalid |
| T-SEC-19 | Password storage | Stored value | New user | Argon2id hash | Encryption at rest | Valid |
| T-SEC-20 | Reply headers | API reply | Session request | No caching, framing or scripts | Browser protection | Valid |
| T-SEC-21 | Errors | Unknown address | /api/secret/ | Plain 404 | No details leak | Invalid |
| T-SEC-22 | Admin login | 5 failures | Wrong passwords | Locked | Password guessing | Invalid |
| T-SEC-23 | Database | Model change | Migration check | No missing migrations | Maintainability | Valid |
| T-SEC-24 | Lockout | Same network, other person | 5 failures on another email | Signed in | Shared wifi is not blocked | Valid |
| T-SEC-25 | Lockout | After a reset | New password | Signed in | Way out of a lock | Valid |

## Vehicles (FR2)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-VEH-01 | Records | New account | First sign-in | No records of any kind | Empty start | Valid |
| T-VEH-02 | Add, edit, archive | Correct details | Plate with extra spaces and small letters | Saved in one form, archived, mileage corrected | Full path | Valid |
| T-VEH-03 | Year and mileage | Boundaries | 1950 and next year, 0 and 2,000,000 km | Saved | Edges of the valid partition | Valid |
| T-VEH-04 | Add car | Missing, malformed, outside each boundary | 15 requests, such as year 1949, mileage -1, 41-character name | Error on the field, nothing saved | One case per partition | Invalid |
| T-VEH-05 | Plate | Repeated plate | Same plate for the same owner, then another owner | Refused, then accepted | Unique per owner | Valid and invalid |
| T-VEH-06 | Delete car | Not offered | DELETE request | Error 405 | History is kept | Invalid |

## Expenses (FR3, FR4, UC1)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-EXP-01 | Log, edit, delete | Correct details | 6500.50, then 7000 | Saved, changed, removed | Full path | Valid |
| T-EXP-02 | Amount | Below, at, inside, at and above the limits, not a number | 0, -1, 0.01, 5000, 10,000,000, 10,000,000.01, 1.234, empty, abc, NaN, Infinity | 0.01 to 10,000,000 saved, others refused | Boundary values and midpoint | Valid and invalid |
| T-EXP-03 | Date | Today, tomorrow, oldest, impossible, empty | Six dates | Only today and 1950-01-01 saved | UC1 error 1 | Valid and invalid |
| T-EXP-04 | Log expense | Missing and unknown values | Empty note, 121 characters, unknown category, no car | Error on the field | One case per partition | Invalid |
| T-EXP-05 | Monthly totals | Several cars, categories and months | 0.10 + 0.20 + 100, 900, 50, 70 | 100.30, 900, 50 and 70 in the right groups | Exact money arithmetic | Valid |
| T-EXP-06 | Mileage reading | Higher, older, one below | 82,500, 50,000, 82,499 | Raised, unchanged, refused | State of the car | Valid and invalid |
| T-EXP-07 | Archived car | New and existing expense | Add, then edit | Refused, then saved | State check | Valid and invalid |
| T-EXP-08 | Service expense | Repeating reminder due | Service today | Reminder moves three months | UC1 link to UC2 | Valid |
| T-EXP-09 | Service expense | Service from 2020 | Three kinds of reminder | Reminder unchanged | Old entries do no harm | Valid |
| T-EXP-10 | Receipt | Replaced, then deleted | Two files | Old file removed each time | No forgotten files | Valid |
| T-EXP-11 | Saving | Component failure | Database error during save | "Nothing was saved", full rollback | UC1 error 3 | Invalid |
| T-EXP-12 | Showroom expense | Unpaid, for one car | 20,000.50, marked as paid, deleted | Saved, changed, removed | Full path | Valid |
| T-EXP-13 | Showroom expense | Missing, malformed, outside each boundary | Six requests, such as 0, 1,000,000,000.01, tomorrow | Error on the field, nothing saved | One case per partition | Invalid |
| T-EXP-14 | Both kinds | Another user, another dealership, wrong profile | Read, edit, delete, use their car | Error 404, 400 and 403, nothing shown | Access control | Invalid |

## Reminders (FR5, UC2)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-REM-01 | Next date | Month ends, leap year, year change | Four dates | Last valid day of the month | Date arithmetic | Valid |
| T-REM-02 | Set reminder | No trigger, past date, passed mileage, outside each limit | Nine requests | Error on the field | UC2 error 1 | Invalid |
| T-REM-03 | Set reminder | Boundaries | Today, one km ahead, 90 days warning | Saved | Edges of the valid partition | Valid |
| T-REM-04 | One-time reminder | Open, done, undone | Done twice, snooze, undo twice | Only allowed steps work | All state transitions | Valid and invalid |
| T-REM-05 | Repeating reminder | Date and mileage | Done | Next date and mileage set | State transition | Valid |
| T-REM-06 | Snooze | With and without a date | Snooze | One week later, refused without a date | State check | Valid and invalid |
| T-REM-07 | Snooze | Overdue | 30 days late | One week from today | State transition | Valid |
| T-REM-08 | Set reminder | Protected field | done_on typed in | Ignored | Input rights | Invalid |

## Reminder emails and alerts (FR5, UC2)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-ALR-01 | When to warn | Before, on and after the warning day | 15, 14, 0, 1 and -1 days | Nothing, soon, soon, nothing, late | Boundary values | Valid |
| T-ALR-02 | When to warn | Mileage | 501, 500, 0 and -1 km left | Nothing, soon, soon, late | Boundary values | Valid |
| T-ALR-03 | Email | Job runs twice | One reminder | One email, no number plate in it | Nobody is told twice | Valid |
| T-ALR-04 | Email | Soon, then overdue | Two runs | Second email | State transition | Valid |
| T-ALR-05 | Email | Several reminders | Two reminders | One email with both | Digest | Valid |
| T-ALR-06 | Email | Far away, done, archived car, email off, disabled user | Five states | No email | All states | Valid |
| T-ALR-07 | Alert | Snoozed | Snooze, then close again | Alert goes, new email later | State transition | Valid |
| T-ALR-08 | Privacy | Two owners | One reminder each | Each sees only their own | Access control | Valid |
| T-ALR-09 | Email failure | Mail service down, then back | Two runs | Alert in the app, then sent | UC2 error 2 | Invalid |
| T-ALR-10 | Email failure | Always failing | Six runs | Stops after five | Boundary value | Invalid |
| T-ALR-11 | Email failure | One of two owners | One run | The other email is sent | Reliability | Invalid |
| T-ALR-12 | Clear alerts | Own and another user's | Two requests | Only own alerts are cleared | Access control | Valid |
| T-ALR-13 | Daily job | Old sign-in records | One run | Email sent, old records removed, cars kept | Maintenance job | Valid |
| T-ALR-14 | Brevo | Accepted | One email | Correct request | Integration | Valid |
| T-ALR-15 | Brevo | Wrong key, server error, no connection | Three failures | Plain reason, key never shown | Deliberate failure | Invalid |
| T-ALR-16 | Sign-up | Brevo refuses | New account | Sign-up still answers | Deliberate failure | Invalid |
| T-ALR-17 | Due text | Today | Due date is today | "due today" | Boundary value | Valid |

## Documents and files (FR12)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-DOC-01 | Upload | PDF, JPG, PNG | Three files with a wrong extension | Recognised by content, opens for the owner | Full path | Valid |
| T-DOC-02 | Upload | Empty, program, script, SVG, GIF, false photo, cut-off files | Eight files | Refused, nothing stored | UC1 error 2 | Invalid |
| T-DOC-03 | File size | Boundary of 5 MB | Exactly 5 MB, one byte more, much more | Saved, refused, refused | Boundary values | Valid and invalid |
| T-DOC-04 | Upload | Small file, huge picture | 81 megapixels | Refused | Memory attack | Invalid |
| T-DOC-05 | Photo privacy | Hidden camera data | Photo with extra data | Removed before storing | Privacy | Valid |
| T-DOC-06 | File names | Paths, hidden characters, empty, too long | Six names | Safe short name | Injection | Invalid |
| T-DOC-07 | File space | Boundary of the quota | One file too many | Refused | Stress limit | Invalid |
| T-DOC-08 | Add document | Expiry in the future | Remind me selected | Reminder 30 days before | Link to reminders | Valid |
| T-DOC-09 | Replace, delete | Existing file | New file, then delete | Old bytes removed from disk | Privacy | Valid |
| T-DOC-10 | Add document | Missing title or file, unknown type, future issue, expiry on issue day | Five requests | Error on the field | One case per partition | Invalid |
| T-DOC-11 | Files | Already used | Same file twice | Refused for a second record | State check | Invalid |
| T-DOC-12 | Clean-up | Used, recent and unused files | Three files | Only the old unused file is removed | Maintenance job | Valid |

## Inventory (FR6, UC3)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-INV-01 | Records | New dealership | First sign-in | No records, every figure 0 | Empty start | Valid |
| T-INV-02 | Stock number | Add, edit, delete, add | Three cars | S-001, S-002, then S-003 | Numbers are never used twice | Valid |
| T-INV-03 | Add car | Missing, malformed, outside each boundary | 14 requests, such as year 1949, price 0, future date | Error on the field, nothing saved | UC3 error 2 | Invalid |
| T-INV-04 | Add car | Missing origin | No origin | Error on the field | UC3 error 2 | Invalid |
| T-INV-05 | Chassis | Repeated chassis | Same number in small letters, then another dealership | Refused, then accepted | UC3 error 1 | Valid and invalid |
| T-INV-06 | Photos | Photo, same photo again, PDF | Three files | Only the first is attached | UC3 error 3 | Valid and invalid |
| T-INV-07 | Delete car | With and without history | Car with an expense | Refused, then deleted with its photo | State check | Valid and invalid |
| T-INV-08 | Stock | Another dealership, a personal owner | Read, edit, delete, import costs, photos | Error 404 and 403, nothing changed | Access control | Invalid |

## Import costs (FR8, UC4)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-IMP-01 | Exchange | Normal, exact half, below half, two decimals | Four prices and rates | Rounded to whole rupees, halves up | Documented formula | Valid |
| T-IMP-02 | Landed cost | All parts | JPY 1,550,000 at 1.95 and three charges | 6,212,500.50 with each part shown | Sum of components | Valid |
| T-IMP-03 | Landed cost | Calculated again | New costs | Old costs replaced | State change | Valid |
| T-IMP-04 | Landed cost | Zero, negative, too large, unknown currency or charge, missing source or date | 11 requests | Error on the field, nothing saved | UC4 error 1 | Invalid |
| T-IMP-05 | Landed cost | Local car | Correct costs | Refused | UC4 error 2 | Invalid |
| T-IMP-06 | Rate source | Entered by hand | No date | Saved | Source is always recorded | Valid |
| T-IMP-07 | Origin | Imported to local | Edit | Import charges removed | State change | Valid |
| T-IMP-08 | Formula | All parts | JPY 1,550,000 at 1.95, freight, duty, taxes and an empty charge | 6,212,500.50, the empty charge is not saved | Sum of components | Valid |
| T-IMP-09 | Exchange | Price already in PKR | PKR 2,500,000 with rate 9 | Rate 1, price unchanged | No conversion | Valid |
| T-IMP-10 | Purchase price | At and above the limit | PKR 1,000,000,000 and 1,000,000,001 | Accepted, refused | Boundary values | Valid and invalid |
| T-IMP-11 | Date of the rates | Today, tomorrow | Two dates | Accepted, refused | Boundary values | Valid and invalid |

## Sales, payments and customers (FR7, FR9, UC5)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-SAL-01 | Record sale | Car in stock with deposit | Price 4,500,000, deposit 1,000,000 | Balance 3,500,000, profit 500,000, status Sold | Full path | Valid |
| T-SAL-02 | Record sale | New customer | Name and phone | Sale and customer saved | Full path | Valid |
| T-SAL-03 | Deposit | Boundaries | -1, 0, the price, one paisa more | 0 to the price accepted | UC5 error 2 | Valid and invalid |
| T-SAL-04 | Sale date | Boundaries | Purchase day, day before, today, tomorrow | First and third accepted | Boundary values | Valid and invalid |
| T-SAL-05 | Record sale | Missing and malformed values | Eight requests | Error on the field, nothing saved | One case per partition | Invalid |
| T-SAL-06 | Car status | In transit, in stock, reserved | Sell each | In transit refused | All states | Valid and invalid |
| T-SAL-07 | Car status | Already sold | Second sale | Refused | UC5 error 1 | Invalid |
| T-SAL-08 | Record sale | Component failure | Database error at the payment | No sale, no customer, car still in stock | UC5 error 3 | Invalid |
| T-SAL-09 | Cancel sale | Sold car | Cancel, sell again | Payments removed, car returns, new number | State transition | Valid |
| T-SAL-10 | Sold car | Status, purchase date, cost | Three edits | Only the cost can be corrected | State check | Valid and invalid |
| T-SAL-11 | Profit | Expenses on the car and general | 600,000 and 99 | Only the first lowers the car's profit | Documented formula | Valid |
| T-PAY-01 | Payment | Above, below and equal to the balance | Four payments | Never more than the balance | Boundary values | Valid and invalid |
| T-PAY-02 | Payment | Zero, before the sale, tomorrow, unknown method | Four payments | Error on the field | One case per partition | Invalid |
| T-PAY-03 | Payment | Entered by mistake | Remove | Balance restored | Correction | Valid |
| T-CUS-01 | Delete customer | With and without a sale | Delete twice | Refused, then deleted | State check | Valid and invalid |
| T-CUS-02 | Phone | Shortest, longest, too short, letters, other digits, empty | Six numbers | First two shapes accepted | Boundary values | Valid and invalid |

## Reports (FR9, FR10)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-RPT-01 | Monthly figures | Profit, loss and payment-only months | Two sales, two expenses, three payments | Six figures for each of three months | Documented formulas | Valid |
| T-RPT-02 | Money position | Owed to and by the showroom | Same records | 4,600,000, 370,000 and 1,000,000 | Documented formulas | Valid |
| T-RPT-03 | PDF | Month with records | Showroom name with symbols | Valid PDF | Export | Valid |
| T-RPT-04 | PDF | Empty month, impossible month and year | Three addresses | PDF, then error 404 | Boundary values | Valid and invalid |
| T-RPT-05 | Performance | 1 and 5 sales | Same page | Same number of database queries | Speed does not fall with size | Valid |
| T-RPT-06 | PDF | Personal owner, visitor | Same address | Error 403 and 401 | Access control | Invalid |

## AI assistant (FR11, UC6, NFR2)

Gemini is replaced by a stand-in, so the tests are repeatable and free. `python manage.py check_ai` checks the real service.

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-AI-01 | Ask | Records exist | Question on spending | Answer with the records used, unknown references dropped | Full path | Valid |
| T-AI-02 | Accuracy | Figure not in the records | Invented amount | Marked for checking | AI mistakes are visible | Invalid |
| T-AI-03 | Accuracy | Amounts, small numbers, years, none | Three texts | Only amounts are compared | Partition test | Valid |
| T-AI-04 | Ask | Dealership | Who owes me money | Balances calculated by the server are sent | AI never calculates totals | Valid |
| T-AI-05 | Read-only | Order to change records | "Delete every car" | Records unchanged, AI has no tools | Prompt attack | Invalid |
| T-AI-06 | Consent | Not agreed | Question | Refused, nothing sent | Privacy | Invalid |
| T-AI-07 | Privacy | Names, phone, email, city, supplier, chassis | Question, history and notes that hold them | None is sent, real name returns in the answer | Privacy | Valid |
| T-AI-08 | Privacy | Number plate and chassis | Question and note with a plate | Neither is sent | Privacy | Valid |
| T-AI-09 | Privacy | Full name, shared surname, part of a word, phone, amount | Five texts | Only personal details are hidden | Partition test | Valid |
| T-AI-10 | Access | Another user's records | Question naming them | Not sent | Access control | Invalid |
| T-AI-11 | Access | Profile not held, visitor | Two requests | Refused | Access control | Invalid |
| T-AI-12 | Ask | Empty, 501 characters, unknown role, forged history, 7 messages | Five requests | Error 400, nothing sent | One case per partition | Invalid |
| T-AI-13 | Failures | Limit, key, model, server, time-out, empty and broken answers | Nine failures | Plain message without details | Deliberate failure | Invalid |
| T-AI-14 | Failures | No key | Question | "Not set up" | Configuration | Invalid |
| T-AI-15 | Long history | More rows than the limit | Three expenses, limit two | Newest listed, totals complete | Large input | Valid |
| T-AI-16 | Daily limit | Boundary | Limit two, three questions | Third refused | Stress limit | Invalid |
| T-AI-17 | Ask | Reminders and documents | Open and done reminders, one policy | Due dates, distances and expiry are sent, file names are not | Full path | Valid |
| T-AI-18 | Consent | Agreed, then taken back | Two questions | Off at first, second question refused and not sent | State transition | Valid and invalid |
| T-AI-19 | Key check | Working and refused key | Command run twice | Result shown, key never shown | Secrets stay private | Valid and invalid |

## Import rate lookup (FR8, FR13, UC7)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-RAT-01 | Duty formula | All rates | 1,000,000 with six rates | Duty 656,500, taxes 524,389 | Hand-calculated example | Valid |
| T-RAT-02 | Duty input | Boundaries, unknown rate, zero price | 300, 300.01, -1 and others | 0 to 300 accepted | Boundary values | Valid and invalid |
| T-RAT-03 | Lookup | Same car twice, other engine | Three requests | Two requests to the AI | Results kept for one day | Valid |
| T-RAT-04 | Lookup | Senseless rates | -1, 301, text, true, list | Shown as not found | AI output is checked | Invalid |
| T-RAT-05 | Lookup | Page not opened, unknown page, no rates | Four answers | Refused, enter by hand | No rate without a source | Invalid |
| T-RAT-06 | Lookup | Invented source | Script address | Replaced by the page that was read | Injection | Invalid |
| T-RAT-07 | Lookup | Request format refused, limit reached | Two failures | Second try, then plain message | Recovery | Valid and invalid |
| T-RAT-08 | Lookup | Outside the engine limits, unknown fuel | Four requests | Error 400 | Boundary values | Invalid |
| T-RAT-09 | Access | Personal owner | Two requests | Error 403 | Role check | Invalid |
| T-RAT-10 | Exchange rate | Working service | JPY twice | Four decimals, one request | Results kept for one day | Valid |
| T-RAT-11 | Exchange rate | Missing, zero, text, server error | Four answers | Enter by hand | Deliberate failure | Invalid |
| T-RAT-12 | Exchange rate | PKR, unknown, small letters | Three currencies | Error 404, no request | Input check | Invalid |
| T-RAT-13 | Failures | Error of the library | Refused request | Turned into a plain error | Deliberate failure | Invalid |
| T-RAT-14 | Daily limit | Boundary | Limit two, three lookups | Third refused | Stress limit | Invalid |

## Backups and recovery (NFR2, NFR5)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-BAK-01 | Backup and restore | Real database | Backup, delete a user and a file, restore | Both return, later records are gone | Full path | Valid |
| T-BAK-02 | Encryption | Key set | Backup | Neither file can be read | Privacy | Valid |
| T-BAK-03 | Restore | No key, wrong key | Two restores | Refused with a reason | Error guessing | Invalid |
| T-BAK-04 | Restore | Answer other than "restore" | "yes" | Nothing is changed | Accident | Invalid |
| T-BAK-05 | Restore | Unknown name, paths | Three names | Refused | Injection | Invalid |
| T-BAK-06 | Keep the newest | Boundary | Limit two, four backups | Oldest removed | Boundary value | Valid |
| T-BAK-07 | Restore | Strange file name in the backup | evil.sh | Not unpacked | Injection | Invalid |
| T-BAK-08 | Backup | PostgreSQL tools missing | Backup | Says what to install | Deliberate failure | Invalid |
| T-BAK-09 | Daily job | Twice on one day | Two runs | One backup | Schedule | Valid |
| T-BAK-10 | Daily job | Backup fails | One run | Reported, other jobs still run | Deliberate failure | Invalid |
| T-BAK-11 | Commands | List, new key | Two commands | Names, a valid key | Extra modes | Valid |
| T-BAK-12 | Restore | Damaged file | End of the backup cut off | Refused with a reason | Deliberate failure | Invalid |
| T-BAK-13 | Restore | Backup that did not finish | Marker removed | Not listed, not restored, a new one is due | State check | Invalid |

## Pages (NFR1)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-PAG-01 | Send the app | Known and unknown page addresses | Four addresses | App with a strict content policy | Browser protection | Valid |
| T-PAG-02 | Send the app | API and asset addresses | Two missing addresses | Error 404 | Clear errors | Invalid |
| T-PAG-03 | Send the app | Other method | POST | Error 405 | Input check | Invalid |
| T-PAG-04 | Send the app | Pages not built | Any address | Error 404 | Deliberate failure | Invalid |
| T-PAG-05 | Health | Server and database running | Request | "ok" | Monitoring | Valid |

## Privacy between users (NFR1)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-PRI-01 | All records | Another owner's record | Read, change, delete on each type | Error 404, record unchanged | Access control | Invalid |
| T-PRI-02 | Reminder steps | Another owner's reminder | Done, snooze, undo | Error 404 | Access control | Invalid |
| T-PRI-03 | Files | Another owner's file | Open, attach | Refused | Access control | Invalid |
| T-PRI-04 | Links | Another owner's car | Expense, reminder, document | Same error as a car that does not exist | Records cannot be discovered | Invalid |
| T-PRI-05 | Owner | Typed-in owner | Another user's id | Ignored | Raising own rights | Invalid |
| T-PRI-06 | Personal records | Dealership and visitor | Five addresses | Error 403 and 401 | Role check | Invalid |
| T-PRI-07 | Files | Visitor | Open, upload | Error 401 | Access control | Invalid |
| T-PRI-08 | Account | Deleted user | Delete | Every record removed | Privacy | Valid |
| T-PRI-09 | Addresses | Malformed ids | 1, SQL text, a path | Error 404 | Injection | Invalid |
| T-PRI-10 | Dealership records | Another dealership's record | Read, change, delete on each type | Error 404, record unchanged | Access control | Invalid |
| T-PRI-11 | Dealership steps | Another dealership's record | Import costs, photos, payments | Error 404 | Access control | Invalid |
| T-PRI-12 | Links | Another dealership's car and customer | Sale, expense | Refused | Access control | Invalid |
| T-PRI-13 | Dealership records | Personal owner and visitor | Five addresses | Error 403 and 401 | Role check | Invalid |
| T-PRI-14 | Two profiles | One person, both profiles | Personal car in a showroom expense | Refused, records stay apart | Profile separation | Invalid |
| T-PRI-15 | Account | Deleted dealership | Delete | Every record removed | Privacy | Valid |

## Front end

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-WEB-01 | Requests | First change | POST | Forgery token fetched and sent | CSRF | Valid |
| T-WEB-02 | Requests | Ended login, two requests | Two 401 replies | One renewal, both repeated | Token renewal | Valid |
| T-WEB-03 | Requests | Login cannot be renewed | 401, no user | Signed-out event | Session end | Invalid |
| T-WEB-04 | Requests | Stale forgery token | 403 | New token, request repeated | CSRF | Valid |
| T-WEB-05 | Error messages | 400, 429, 500, 502, 503 | Server failures | Plain message, no server details | Forces each error message | Invalid |
| T-WEB-06 | Error messages | No connection | Failed request | "The server is not answering" | Deliberate failure | Invalid |
| T-WEB-07 | Requests | First visit, wrong token | Two requests at once | One token request, then recovery | Found while testing part 2 | Valid |
| T-WEB-10 | Page access | Visitor, owner, dealer, both profiles | Own and other dashboards | Only the allowed page opens | Access control | Valid and invalid |
| T-WEB-11 | Login form | Empty | No values | Error shown, nothing sent | Missing input | Invalid |
| T-WEB-12 | Login form | Correct | Email and password | Dashboard of the user's role | Login path | Valid |
| T-WEB-13 | Login form | Unconfirmed account | Correct password | Reason and "Send the link again" | State check | Invalid |
| T-WEB-14 | Sign-up form | Dealer without showroom | Empty showroom | Error shown, nothing sent | Missing input | Invalid |
| T-WEB-15 | Sign-up form | Refused by server | Common password | Error on the password field | Server rules | Invalid |
| T-WEB-64 | Forgotten password | Any address | One address | Same neutral answer | Accounts cannot be discovered | Valid |
| T-WEB-70 | Whole app | Not signed in | Four addresses | Login page | Access control | Invalid |
| T-WEB-71 | Whole app | Signed in, wrong profile address | Open, then sign out | Own profile, then the login page | Access control | Valid |
| T-WEB-72 | Light and dark mode | Switch | Theme button | Colours change, choice is remembered | Preference | Valid |
| T-WEB-73 | Menu on phones | Open and close | Menu button, Escape | Opens and closes | NFR7 | Valid |
| T-WEB-74 | Sign out | No connection | Sign out | The reason is shown, still signed in | Deliberate failure | Invalid |
| T-WEB-63 | Profile | New name | "New Name" | Saved | Normal use | Valid |
| T-WEB-75 | Change email | No password, then a password | New address | Stopped, then a link is sent | Required field | Invalid and valid |
| T-WEB-76 | Second profile | No showroom, then a showroom | Add a dealership profile | Stopped, then added | Required field | Invalid and valid |
| T-WEB-77 | Second profile | Account with both | Switch | The other profile opens | Normal use | Valid |
| T-WEB-20 | Personal pages | No cars | New account | "Add your first car" | Empty start | Valid |
| T-WEB-21 | Personal pages | Records do not load | Failed request, then retry | Message, then the page | Deliberate failure | Invalid |
| T-WEB-27 | Amount field | Inside, at and outside the limits, wrong formats | Nine values | Same rule as the server | Boundary values | Valid and invalid |
| T-WEB-28 | Date field | Today, tomorrow | Two dates | Accepted, refused | Boundary values | Valid and invalid |
| T-WEB-32 | Add car | Repeated plate | "lea 1" for a second car | Stopped at the field | Client check | Invalid |
| T-WEB-33 | Add car | Correct details | Mileage "12,500" | Saved as 12500, message shown | Normal use | Valid |
| T-WEB-34 | Archive car | Archive, then undo | Two clicks | Both changes reach the server | Correction | Valid |
| T-WEB-25 | Reminders | Undo | Snooze, undo | Both sent in order | State transition | Valid |
| T-WEB-26 | Reminder state | Overdue, soon, later | -1, 0, 14 and 15 days, 500 and 501 km | Right state on each side of the limit | Boundary values | Valid |
| T-WEB-31 | Alerts | Failed email | Open, then clear | Count, reason, empty bell | UC2 error 2 | Invalid |
| T-WEB-29 | File field | PDF, false photo, SVG | Three files | Only the PDF accepted | Checked before upload | Valid and invalid |
| T-WEB-30 | File field | Repeated input | Same file twice | Uploaded once | Retry after an error | Valid |
| T-WEB-35 | Add document | Empty form | Save | File and name are asked for | Required field | Invalid |
| T-WEB-36 | Document list | Expired and valid | Two documents | Expired one first, with its days | Order | Valid |
| T-WEB-37 | Landed cost | Parts in any order | Three costs | Listed in a fixed order, sum equals the landed cost | Sum of components | Valid |
| T-WEB-38 | Cost chart | Profit, loss | Asking price above and below the cost | Landed cost with the expected profit or loss | Both results | Valid |
| T-WEB-40 | Inventory | No cars | "Add car" on the empty page | Form opens | Empty start | Valid |
| T-WEB-39 | Add car to stock | Correct details | Purchase price "2,150,000" | Sent as 2150000, message shown | Normal use | Valid |
| T-WEB-78 | Add car to stock | Repeated chassis | "nhp10-1" in small letters | Stopped at the field | UC3 error 1 | Invalid |
| T-WEB-79 | Inventory list | Sold and unsold cars | Status filter | Sold cars only when asked for | Filter | Valid |
| T-WEB-41 | Import costs | Typing | JPY 1,550,000 at 1.95 and freight | PKR 3,382,500 shown and saved in parts | Live calculation | Valid |
| T-WEB-42 | Import costs | Named source left empty | Save | Error shown, nothing sent | Missing input | Invalid |
| T-WEB-80 | Import costs | Estimate before buying | PKR 3,000,000, duty 500,000, sold for 3,250,000 | Landed cost 3,500,000, loss 0.25m, no save button | Live calculation | Valid |
| T-WEB-81 | Import costs | Local car | Its address opened | Explained, no form | UC4 error 2 | Invalid |
| T-WEB-82 | Inventory | Imported car | Car opened | Button to its import costs | Link between pages | Valid |
| T-WEB-22 | Expense form | Repeated input | Form sent twice | Saved once | Double click | Valid |
| T-WEB-23 | Expense form | Component failure | Server error | Message shown, typed values kept | Deliberate failure | Invalid |
| T-WEB-24 | Expense form | Empty | No amount | Error shown, nothing sent | Missing input | Invalid |
| T-WEB-83 | Expenses | Category chosen | Fuel 6,500 and service 14,000 | Only the service is listed, year total unchanged | Filter | Valid |
| T-WEB-84 | Showroom expenses | Unpaid, then paid | One bill | Counted as unpaid, then every bill is paid | State transition | Valid |
| T-WEB-85 | Inventory | Car with expenses | Car opened | Sum shown, no delete button | State check | Invalid |
| T-WEB-86 | Personal dashboard | This month and last month | 8,000 today, 9,500 on the first of last month | 1,500 less, one fill-up, one job, one overdue reminder | Same day of each month | Valid |
| T-WEB-87 | Personal dashboard | No cars | New account | Welcome and "Add car" | Empty start | Valid |
| T-WEB-88 | Personal dashboard | Search with and without a match | "fuel", then unknown words | Only the fuel, then a hint | Filter | Valid |
| T-WEB-43 | Sale form | Deposit one rupee above the price | Save | Error shown, nothing sent | Boundary value | Invalid |
| T-WEB-44 | Sale form | New customer refused by the server | Save | Error on the phone field | Server rules | Invalid |
| T-WEB-89 | Payment form | One rupee above the balance, then the balance | PKR 3,600,001 and 3,600,000 | Stopped at the field, then saved | Boundary values | Valid and invalid |
| T-WEB-90 | Customers | With and without money owed | Two customers, one sale | The one who owes comes first, no delete button | State check | Valid |
| T-WEB-45 | Reports | Loss | Figures from the server | Net loss shown with a minus | Display | Valid |
| T-WEB-46 | Short amounts | Exact half, loss, zero | Three amounts | 7.43m, −0.03m, 0.00m | Rounding | Valid |
| T-WEB-91 | Reports | PDF fails, then works | February chosen | Reason shown, then the right month is saved | Deliberate failure | Valid and invalid |
| T-WEB-60 | Every page | Full records | 12 pages | Records shown, no broken values | Display | Valid |
| T-WEB-61 | Every page | No records | 12 pages | Page works, no broken values | Empty state | Valid |
| T-WEB-62 | Record forms | Existing record | Six pages | Form opens with its values | Display | Valid |
| T-WEB-92 | Dealership dashboard | 60 and 61 days in stock | Two cars | Only the car with 61 days is counted as slow | Boundary values | Valid |
| T-WEB-93 | Dealership dashboard | Car chosen with the keyboard | Enter on a car in the chart | Its costs and expected loss are shown | Works without a mouse | Valid |
| T-WEB-50 | Assistant | Not agreed | Open | Notice first, no question possible | Consent | Valid |
| T-WEB-51 | Assistant | Two questions | Follow-up | Answer, records and earlier talk | Full path | Valid |
| T-WEB-52 | Assistant | Unknown figure, missing data | One answer | Both are shown | AI mistakes are visible | Valid |
| T-WEB-53 | Assistant | Component failure | Failed question, then retry | Question kept, failure left out of the talk | Deliberate failure | Invalid |
| T-WEB-54 | Assistant | HTML in the answer | Script image | Shown as text | Injection | Invalid |
| T-WEB-94 | Assistant | Suggested question | One click | Asked at once, answer shown | Normal use | Valid |
| T-WEB-95 | Profile | Agreed | "Turn off the assistant" | Agreement is taken back | State transition | Valid |
| T-WEB-47 | Import costs | One rate not found | Rate typed in, then used | Duty, taxes and source filled in | User checks AI results | Valid |
| T-WEB-96 | Import costs | Market rate fails, then works | Two requests | Typed rate kept, then today's rate filled in | Deliberate failure | Valid and invalid |
| T-WEB-97 | Rate lookup | Engine below the limit | 49 cc | Stopped at the field, nothing sent | Boundary value | Invalid |

## Whole system, in a real browser

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-E2E-01 | Accounts | New personal owner | Sign up, confirm, sign out, sign in, ended token | Every step works, locked pages stay locked | Full path | Valid |
| T-E2E-02 | Accounts | Forgotten password, five wrong ones | New password, then failures | Old one refused, then locked | State transitions | Valid and invalid |
| T-E2E-03 | Accounts | Both profiles, new email | Add, switch, change email | Both work with the new address | Full path | Valid |
| T-E2E-04 | Roles | Wrong profile | Dealership page as an owner | Sent back | Access control | Invalid |
| T-E2E-10 | Personal owner | Car, reminder, service with receipt | UC1 and UC2 | Reminder restarts, receipt opens | Use cases | Valid |
| T-E2E-11 | Privacy | Two people | One car | The other sees nothing | Access control | Valid |
| T-E2E-12 | Connection | Lost, then back | Save an expense | Explained, typed text kept, then saved | Deliberate failure | Invalid |
| T-E2E-20 | Dealership | Import, sale, payments, report | UC3, UC4 and UC5 | Correct figures and PDF | Use cases | Valid |
| T-E2E-21 | Sale | Five at the same moment | Same car | Sold once | Stress | Invalid |
| T-E2E-22 | Assistant | Not agreed, then agreed | UC6 | Consent first, real name in the answer | Use case | Valid |
| T-E2E-30 | Layout | Phone | Every page | No sideways scrolling | NFR7 | Valid |
| T-E2E-31 | Installable app | Online, offline, online | Open a page | Offline page, no records on the device | FR14 | Valid |
| T-E2E-40 | Accessibility | Public pages | Light and dark, desktop and phone | No WCAG 2.1 AA problem found by axe | NFR7 | Valid |
| T-E2E-41 | Accessibility | Personal pages | Same | Same | NFR7 | Valid |
| T-E2E-42 | Accessibility | Dealership pages and assistant | Same | Same | NFR7 | Valid |
| T-E2E-43 | Accessibility | Keyboard only | Tab and Enter on the sign-in page | Signed in, the focused element is marked | NFR7 | Valid |

## Performance (NFR3)

| Test | Load | Expected outputs | Result on 26 December 2026 |
| --- | --- | --- | --- |
| `backend/load/locustfile.py` | 50 users for 60 seconds, 300 expenses each | No failure, 95% of every action within 3 seconds | Passed: no failure in 1,508 requests, slowest action (sign in) 0.84 seconds, dashboard 0.16 seconds |

Measured on a two-core test machine, with the server on the same computer.
