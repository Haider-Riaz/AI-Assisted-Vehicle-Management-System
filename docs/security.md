# Security

| Risk | Protection | Tests |
| --- | --- | --- |
| Guessing passwords | Lock after 5 failures for 15 minutes, 20 logins a minute for each address, passwords of 12 characters or more | T-SEC-01 to 04, 24, 25 |
| Stolen database | Argon2id password hashes, encrypted backups | T-SEC-19, T-BAK-02 |
| Finding out who has an account | Same reply for known and unknown emails | T-ACC-05, 10, 15, T-PRO-10 |
| Taking over an account | One-time links that also need the password, warning to the old address | T-ACC-06, 07, T-PRO-08, 09, 14 |
| Stolen login | Cookies that scripts cannot read, 10-minute tokens, cancelled on the server at logout, replay closes the session | T-SEC-09, 12, 13, 15 |
| Forged requests from other sites | Forgery token, SameSite cookies, origin check | T-SEC-10, 11 |
| Reading other people's records | Every query is limited to the signed-in owner, every address checks the role | T-PRI-01 to 15 |
| SQL injection | Queries only through Django's ORM | T-SEC-06 |
| Scripts in pages | React escapes text, strict content policy without inline code | T-PAG-01, T-WEB-54 |
| Harmful uploads | Checked by content, images redrawn, random names, folder without an address | T-DOC-01 to 07 |
| Raising own rights | Only listed fields are read | T-SEC-08, T-PRO-06, T-PRI-05 |
| Private data sent to the AI | Consent, and names, phones, emails, plates and chassis numbers removed | T-AI-06 to 10 |
| Orders hidden in records or web pages | The AI has no way to change anything, its figures are checked | T-AI-02, 05, T-RAT-04 to 06 |
| Leaked keys | Kept in `.env`, never in Git, scanned on every push | gitleaks |
| Weak libraries | Checked on every push | pip-audit, npm audit |

## Limits

- Notes typed by a user are sent to the AI, so a name in a note that is not a customer is not removed.
- Lockout works for each email and network address, so an attacker with many addresses gets more attempts.
- Uploaded files are protected by access rules, not encrypted on the disk. Use a server with disk encryption.
