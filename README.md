# BAC Draft Room

Player signup and a live snake draft for the Baltimore Athletic Club indoor cup. Players sign up from a link. On draft night the captains take turns picking against a clock, and everyone watches on their own phone.

**Status:** finished and tested, but not online yet.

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

It returns a secret. Open `/#/admin/<secret>` on the site, and keep that link private. The admin page has a checklist for the rest: share the signup link, approve people, choose captains, start.

## Put it online

`netlify.toml` has everything [Netlify](https://www.netlify.com) needs. It runs the tests, builds the site and sets the security headers.

1. Make a Netlify site from this repository.
2. Add the two values from `.env.example` as environment variables. Both are safe to be public. Never add a secret key or the database password.
3. Deploy.

## Draft night

**The day before**

- Open the draft on the site. Supabase pauses free projects after about a week without use. If the draft won't load, resume the project in the Supabase dashboard.
- Make a second draft with a different link name and practise on it.
- Ask each captain to open their own link on the phone they'll use, then tap **I'm ready**. iPhones need iOS 16.4 or newer. Android phones need an up-to-date Chrome.

**If something goes wrong**

| What happened | What to do |
|---|---|
| A captain can't pick, and sees what everyone else sees | They opened the public link. Have them open their captain link again on that phone. |
| A captain drops out | Nothing stops. When their time runs out, the app picks the top of their wishlist, or a random player. You can also pause, or pick for them. |
| The wrong player was picked | Press **Undo pick**. It also pauses the draft. |
| Someone else has a captain's link | Press **New link** beside that team on the admin page. The old link stops working. |
| "Connection lost" | It reconnects by itself. Reloading the page is always safe. |

## Test it

```bash
npm test
```

The tests run every draft rule against a temporary Postgres database in memory. They need no account or setup.

## Where things are

| Place | What's in it |
|---|---|
| `src/pages/` | One file per page: home, signup, draft room, admin |
| `src/components/` | The pieces those pages are made of |
| `src/lib/` | Everything that isn't drawing: database calls, live updates, the clock, who stands where |
| `src/styles/` | One stylesheet per part of the app, plus one for printing |
| `supabase/migrations/` | Database tables, then the draft rules as Postgres functions |
| `tests/` | Rules, clock, admin controls, privacy, reactions, line-ups and what the room shows |
| `assets/`, `public/` | The crest, the font, and the picture chats show when someone shares a link |

Browsers can't read the tables directly. Every action goes through a function that checks the secret link, the turn, the clock and the player.

## The look

Maroon, white and gold are the club's kit. Crimson and blue come from the flag of Nepal, black and gold from the flag of Maryland. Three things carry the design:

- **The pitch is the centre of the room.** `src/lib/pitch.js` draws it and works out the line-up. Everyone starts in their main position, then people who can also play elsewhere cover the gaps.
- **Teams have scarves.** `src/lib/knit.js` knits them stitch by stitch, with Dhaka cloth on one end and the Maryland flag on the other. The pick clock is a scarf that unravels.
- **Players have shirts.** The club's own when they sign up, then their team's, numbered with the pick they went at. `src/lib/kits.js` has a pattern for each team colour, so teams don't differ by colour alone.

The font is [Anek](https://github.com/EkType/Anek), free under the licence in `assets/fonts/`.

## Live message limits

Supabase's free plan has [limits](https://supabase.com/docs/guides/realtime/limits) that matter with 40 people watching:

- **200 open connections, and 100 live messages a second**, counting each phone a message reaches. Emoji reactions are therefore added up in the database and sent as one total, at most once a second.
- **20 "I'm here" or "I'm ready" messages a second.** The app never has every phone send one at the same moment, such as at kick-off.

Keep both in mind before adding anything else that sends live messages.
