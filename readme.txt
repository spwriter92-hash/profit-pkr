# ProfitPKR account backend

The site uses Netlify Functions and Netlify Database for signup, login, and sessions. Members can use a mobile number and password without providing an email. The form does not send SMS or verify ownership of the number.

## Development and deployment
- Use Node.js 22 or later. Run `npm ci` and `npm run check` to check the account code.
- Netlify publishes the static site and applies the database migration during deploy. Try signup, page refresh, logout, and login in a Deploy Preview.
- The new database starts empty. Accounts from standalone SQLite installations are not imported automatically.

## Financial/payment limitations
The QR image and deposit form are informational only; no deposit submission is stored or verified and no payment gateway or payouts are connected. Never approve funds based on screenshots or user-entered references; verify directly with the authorized merchant account. Daily profit figures are illustrative and unverified, not guaranteed returns. No admin panel, withdrawals, ledger, or automated profit system is included. Use only payment accounts you own or are authorized to use.
