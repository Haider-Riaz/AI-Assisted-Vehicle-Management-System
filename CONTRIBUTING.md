# Contributing

1. Take the next issue on the board and move it to In Progress.
2. Get the latest `main` and make a branch with the issue number: `feature/11-vehicles`, `fix/30-login-message` or `docs/27-user-guide`.
3. Keep commits small. Start the message with a verb, like `add mileage check to expenses`.
4. Add or change the tests, and their rows in `docs/test-plan.md`.
5. Run the tests before you push.
6. Open a pull request with `Closes #11` and say how you tested it.
7. Another member reviews it. Merge when the checks are green.

`main` is protected and always works. Commit your own work from your own account. If a tool or another person helped, say so in the pull request.

## Bugs

Open an issue with the `bug` label. Say what you did, what happened and what you expected.

## Code style

- names without capital letters, apart from React components and hooks
- Black for Python, Prettier for JavaScript
- a short description for every Python class and function
- never commit `.env`, keys, real customer data or uploaded files
