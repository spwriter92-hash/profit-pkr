# ProfitPKR account backend

## Includes
- Real server-side sign-up/login endpoints (Node.js + Express).
- SQLite user database; passwords stored as bcrypt hashes, not plain text.
- SQLite-backed sessions with HttpOnly and SameSite=Strict cookies.
- Basic validation, login/signup rate limiting, security headers and same-origin checks.
- Front-end served by the Node server.

## Run
Requires Node.js 20+. In this folder run:
1. `npm install`
2. `npm start`
3. Open `http://localhost:3000`

## Hosting
Deploy as a Node.js app (not static hosting). Configure `NODE_ENV=production`, a long random `SESSION_SECRET` (at least 32 random bytes), and the port required by your host. Enable HTTPS and persistent disk storage for the `data/` directory. Back up the database. Never publish secrets or the database file.

## Not yet deployed
This ZIP contains backend code but is not connected to a hosting provider or deployed URL. To connect it publicly, you must choose a Node.js host and configure its environment variables and persistent storage.

## Financial/payment limitations
The QR image and deposit form are informational only; no deposit submission is stored or verified and no payment gateway or payouts are connected. Never approve funds based on screenshots or user-entered references; verify directly with the authorized merchant account. Daily profit figures are illustrative and unverified, not guaranteed returns. No admin panel, withdrawals, ledger, or automated profit system is included. Use only payment accounts you own or are authorized to use.
