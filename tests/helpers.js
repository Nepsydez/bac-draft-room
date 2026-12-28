import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const dir = new URL('../supabase/migrations/', import.meta.url)

// A throwaway Postgres in memory, with stand-ins for the parts Supabase provides.
export async function newDb() {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    -- Older Supabase projects open new tables and functions to everyone. Copy that
    -- here, so the tests prove our own permissions are what keep data private.
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
    create schema realtime;
    create table realtime.sent (payload jsonb, event text, topic text, private boolean);
    create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
      returns void language sql as 'insert into realtime.sent values ($1, $2, $3, $4)';
  `)
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(file, dir), 'utf8'))
  return db
}

// Calls a function the way the website does: as the public "anon" visitor.
export async function call(db, name, args = {}) {
  const keys = Object.keys(args)
  const list = keys.map((k, i) => `${k} => $${i + 1}`).join(', ')
  await db.exec('set role anon')
  try {
    const { rows } = await db.query(`select public.${name}(${list}) as result`, Object.values(args))
    return rows[0].result
  } finally {
    await db.exec('reset role')
  }
}

// The error code a call fails with, or null if it worked.
export const codeOf = (promise) => promise.then(() => null, (e) => e.hint ?? e.message)

// A draft with captains chosen, ready to start.
export async function setup(db, { teams = 4, squad = 9, players = 36, slug = 'cup' } = {}) {
  const { rows } = await db.query('select private.create_draft($1, $2, $3) s', ['Test Cup', slug, teams])
  const admin = rows[0].s
  await call(db, 'admin_configure', {
    p_secret: admin, p_name: 'Test Cup', p_team_count: teams, p_squad_size: squad,
    p_first_pick_seconds: 30, p_pick_seconds: 15,
  })
  const ids = []
  for (let i = 0; i < players; i++) {
    ids.push(await call(db, 'register_player', {
      p_slug: slug, p_name: `Player ${String(i).padStart(2, '0')}`, p_position: 'Forward', p_skill: 'casual',
    }))
  }
  await call(db, 'admin_set_player_status', { p_secret: admin, p_player_ids: ids, p_status: 'approved' })
  let s = await call(db, 'get_draft_state', { p_slug: slug })
  for (const [i, t] of s.teams.entries()) {
    await call(db, 'admin_set_captain', { p_secret: admin, p_team_id: t.id, p_player_id: ids[i] })
  }
  const links = await call(db, 'admin_get_links', { p_secret: admin })
  const pool = ids.slice(teams)
  const state = (secrets = []) => call(db, 'get_draft_state', { p_slug: slug, p_secrets: secrets })
  const start = () => call(db, 'admin_start', { p_secret: admin })

  // Moves the clock instead of waiting: negative means seconds past the deadline.
  const setTimeLeft = (seconds) => db.query(
    `update public.drafts set turn_starts_at = clock_timestamp() - interval '1 minute',
       turn_ends_at = clock_timestamp() + make_interval(secs => $1) where slug = $2`, [seconds, slug])
  const onClock = async () => {
    const now = await state()
    return now.picks.find((p) => p.pickNo === now.draft.currentPick)
  }
  const pick = async (playerId) => {
    await setTimeLeft(10)
    const { pickNo, teamId } = await onClock()
    return call(db, 'make_pick', { p_secret: links[teamId], p_pick_no: pickNo, p_player_id: playerId })
  }
  const timeout = (pickNo) => call(db, 'resolve_timeout', { p_slug: slug, p_pick_no: pickNo })
  return { admin, ids, pool, links, slug, state, start, setTimeLeft, onClock, pick, timeout }
}
