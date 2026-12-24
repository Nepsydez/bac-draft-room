# BAC Draft Room

## Run the site with its SQLite registration database

This project uses Node 22's built-in SQLite support. From the project folder:

```bash
node server.js
```

Open <http://localhost:8000>. The database is created automatically at `data/bac-draft.sqlite` and is ignored by Git.

## Confirmation email setup

Email is sent through Resend when these environment variables are set:

```bash
export RESEND_API_KEY="your_resend_api_key"
export FROM_EMAIL="BAC Draft Room <noreply@your-domain.com>"
node server.js
```

Without those variables, registrations are still saved to SQLite, but confirmation email delivery is disabled.
