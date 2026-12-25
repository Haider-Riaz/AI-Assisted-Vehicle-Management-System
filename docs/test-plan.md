# Test plan

Each ID matches the name or description of an automated test. `T-ACC`, `T-SEC` and `T-PAG` are in `backend/tests`, `T-WEB` is in `frontend/tests`.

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

## Pages (NFR1)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-PAG-01 | Send the app | Known and unknown page addresses | Four addresses | App with a strict content policy | Browser protection | Valid |
| T-PAG-02 | Send the app | API and asset addresses | Two missing addresses | Error 404 | Clear errors | Invalid |
| T-PAG-03 | Send the app | Other method | POST | Error 405 | Input check | Invalid |
| T-PAG-04 | Send the app | Pages not built | Any address | Error 404 | Deliberate failure | Invalid |
| T-PAG-05 | Health | Server and database running | Request | "ok" | Monitoring | Valid |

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
