# BAC Draft Room

Player signup and a live snake draft for the Baltimore Athletic Club indoor cup.

**Status:** being rebuilt with React and Supabase. The draft rules and their tests are done. The signup, admin and draft screens come next.

## Run it

You need Node 22.12 or newer.

```bash
npm install
npm run dev
```

## Test the draft rules

```bash
npm test
```

The tests run every rule against a temporary Postgres database in memory. They need no account or setup.

## Where things are

| Folder | What's in it |
|---|---|
| `src/` | The React website |
| `supabase/migrations/` | Database tables, then the draft rules as Postgres functions |
| `tests/` | Tests for the rules, clock, admin controls and privacy |

Browsers can't read the tables directly. Every action goes through a function that checks the secret link, the turn, the clock and the player.
