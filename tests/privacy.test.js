import { beforeEach, describe, expect, it } from 'vitest'
import { call, codeOf, newDb, setup } from './helpers.js'

let db
beforeEach(async () => { db = await newDb() })

const admin = (d, name, args = {}) => call(db, name, { p_secret: d.admin, ...args })

describe('privacy', () => {
  const asAnon = async (sql) => {
    await db.exec('set role anon')
    try { return await codeOf(db.query(sql)) } finally { await db.exec('reset role') }
  }
  it('blocks every table and helper from the website', async () => {
    for (const t of ['drafts', 'players', 'teams', 'picks', 'links', 'wishlists', 'reactions']) {
      for (const sql of [`select * from public.${t}`, `delete from public.${t}`]) {
        expect(await asAnon(sql), sql).toMatch(/permission denied/)
      }
    }
    expect(await asAnon(`select private.create_draft('Hack', 'hack')`)).toMatch(/permission denied/)
  })
  it('exposes no public function the tests do not know about', async () => {
    const { rows } = await db.query(`select proname from pg_proc where pronamespace = 'public'::regnamespace order by 1`)
    expect(rows.map((r) => r.proname)).toEqual([
      'admin_configure', 'admin_edit_player', 'admin_get_links', 'admin_pause', 'admin_pick', 'admin_replace_link',
      'admin_reset', 'admin_resume', 'admin_set_captain', 'admin_set_player_status', 'admin_set_reactions', 'admin_start',
      'admin_undo', 'get_draft_state', 'make_pick', 'react', 'register_player', 'resolve_timeout', 'save_wishlist', 'update_team'])
  })
  it('shows skill to captains and admin only, and wishlists to their owner only', async () => {
    const d = await setup(db)
    await call(db, 'register_player', { p_slug: 'cup', p_name: 'Pending Pat', p_position: 'GK', p_skill: 'casual' })
    const [a, b] = Object.values(d.links)
    await call(db, 'save_wishlist', { p_secret: a, p_player_ids: [d.pool[3], d.pool[1]] })
    const viewer = await d.state(['made-up'])
    expect(JSON.stringify(viewer)).not.toMatch(/skill|status":"approved|Pending Pat/)
    for (const secret of [d.admin, ...Object.values(d.links)]) expect(JSON.stringify(viewer)).not.toContain(secret)
    expect(viewer.me).toEqual({ isAdmin: false, teamId: null })
    expect(viewer.wishlist).toEqual([])
    const mine = await d.state([a])
    expect(mine.wishlist).toEqual([d.pool[3], d.pool[1]])
    expect(mine.players[0].skill).toBe('casual')
    expect(JSON.stringify(mine)).not.toContain('Pending Pat')
    expect((await d.state([b])).wishlist).toEqual([])
    const boss = await d.state([d.admin])
    expect(boss.wishlist).toEqual([])
    expect(boss.players.some((p) => p.name === 'Pending Pat' && p.status === 'pending')).toBe(true)
    expect((await d.state([d.admin, a])).me).toMatchObject({ isAdmin: true, teamId: expect.any(String) })
  })
  it('keeps one draft\'s links out of another', async () => {
    const d = await setup(db)
    const e = await setup(db, { slug: 'other', players: 6 })
    expect((await e.state([d.admin, Object.values(d.links)[0]])).me).toEqual({ isAdmin: false, teamId: null })
    const team = (await e.state()).teams[0].id
    expect(await codeOf(admin(d, 'admin_replace_link', { p_team_id: team }))).toBe('NOT_FOUND')
    expect(await codeOf(admin(d, 'update_team', { p_name: 'Mine', p_colour: '#000000', p_team_id: team }))).toBe('NOT_FOUND')
  })
  it('refuses a captain or stranger every admin action', async () => {
    const d = await setup(db)
    const team = (await d.state()).teams[0].id
    const calls = {
      admin_configure: { p_name: 'x', p_team_count: 2, p_squad_size: 5, p_first_pick_seconds: 30, p_pick_seconds: 15 },
      admin_set_reactions: { p_on: false }, admin_set_player_status: { p_player_ids: [d.pool[0]], p_status: 'declined' },
      admin_edit_player: { p_player_id: d.pool[0], p_name: 'xx', p_position: 'GK', p_skill: 'casual' },
      admin_set_captain: { p_team_id: team, p_player_id: d.pool[0] }, admin_get_links: {}, admin_replace_link: {},
      admin_start: {}, admin_pause: {}, admin_resume: {}, admin_undo: { p_pick_no: 1 },
      admin_pick: { p_pick_no: 1, p_player_id: d.pool[0] }, admin_reset: {},
    }
    for (const secret of [d.links[team], 'made-up', '', null]) {
      for (const [name, args] of Object.entries(calls)) {
        expect(await codeOf(call(db, name, { p_secret: secret, ...args })), name).toBe('BAD_LINK')
      }
    }
  })
  it('kills old links when replaced or when the captain changes', async () => {
    const d = await setup(db)
    const { teams } = await d.state()
    const old = d.links[teams[0].id]
    await call(db, 'save_wishlist', { p_secret: old, p_player_ids: [d.pool[0]] })
    await admin(d, 'admin_set_captain', { p_team_id: teams[0].id, p_player_id: d.pool[9] })
    expect(await codeOf(call(db, 'get_draft_state', { p_secrets: [old] }))).toBe('BAD_LINK')
    const fresh = (await admin(d, 'admin_get_links'))[teams[0].id]
    expect((await call(db, 'get_draft_state', { p_secrets: [fresh] })).wishlist).toEqual([])
    const newAdmin = await admin(d, 'admin_replace_link')
    expect(await codeOf(admin(d, 'admin_pause'))).toBe('BAD_LINK')
    expect((await d.state([newAdmin])).me.isAdmin).toBe(true)
  })
  it('lets captains rename only their own team', async () => {
    const d = await setup(db)
    const { teams } = await d.state()
    const rename = (args) => call(db, 'update_team', { p_secret: d.links[teams[0].id], p_name: 'Net Six and Chill', p_colour: '#ABCDEF', ...args })
    await rename()
    expect((await d.state()).teams[0]).toMatchObject({ name: 'Net Six and Chill', colour: '#abcdef' })
    expect(await codeOf(rename({ p_team_id: teams[1].id }))).toBe('BAD_LINK')
    expect(await codeOf(rename({ p_colour: 'red' }))).toBe('BAD_INPUT')
  })
})

describe('live updates', () => {
  it('announces each change with only a version number', async () => {
    const d = await setup(db)
    await db.exec('delete from realtime.sent')
    await d.start()
    const { version } = await d.state()
    const { rows } = await db.query('select * from realtime.sent')
    expect(rows).toEqual([{ payload: { version }, event: 'changed', topic: 'draft:cup', private: false }])
    const again = await call(db, 'get_draft_state', { p_slug: 'cup', p_known_version: version })
    expect(again).toEqual({ unchanged: true, version, serverNow: expect.any(Number) })
  })
  it('still saves the pick if the announcement fails', async () => {
    const d = await setup(db)
    await d.start()
    await db.exec('drop function realtime.send(jsonb, text, text, boolean)')
    await d.pick(d.pool[0])
    expect((await d.state()).draft.currentPick).toBe(2)
  })
})
