# BAC Draft Room

Player signup and a live snake draft for the Baltimore Athletic Club indoor cup.

**Status:** being rebuilt with React and Supabase. Signup, the admin page and the live draft room work, with a lobby, reveals, sounds and emoji reactions. Hosting comes next.

## Run it

You need Node 22.12 or newer and a free [Supabase](https://supabase.com) project.

1. In the Supabase SQL Editor, run each file in `supabase/migrations/` once, in number order.
2. Copy `.env.example` to `.env.local` and fill in your project URL and publishable key.
3. Install and start the site:

```bash
npm install
npm run dev
```

## Make a draft

Run this in the Supabase SQL Editor. The second value is used in the links, so keep it short, with lowercase letters, numbers and dashes.

```sql
select private.create_draft('BAC Indoor Cup', 'indoor-cup');
```

It returns a secret. Open `/#/admin/<secret>` on the site, and keep that link private. Everything else is done from the admin page.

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
| `tests/` | Tests for the rules, clock, admin controls, privacy, reactions and what the room shows |

Browsers can't read the tables directly. Every action goes through a function that checks the secret link, the turn, the clock and the player.

## Live message limits

Supabase's free plan allows 200 open connections and 100 live messages a second, and counts each phone a message reaches. Emoji reactions are therefore added up in the database and sent as one total, at most once a second. Keep that in mind before adding anything else that sends live messages.
