import { beforeEach, describe, expect, it } from 'vitest'
import { call, codeOf, newDb, setup } from './helpers.js'

let db
beforeEach(async () => { db = await newDb() })

const admin = (d, name, args = {}) => call(db, name, { p_secret: d.admin, ...args })

describe('signup', () => {
  const join = (args) => call(db, 'register_player', {
    p_slug: 'cup', p_name: 'Sam Lee', p_position: 'GK', p_skill: 'casual', ...args,
  })
  beforeEach(() => setup(db, { players: 5 }))

  it('tidies text and waits for approval', async () => {
    await join({ p_name: '  Sam   Lee ', p_nickname: '  ', p_position2: 'GK' })
    const { rows } = await db.query(`select * from public.players where name = 'Sam Lee'`)
    expect(rows[0]).toMatchObject({ status: 'pending', nickname: null, position2: null })
  })
  it('rejects the same name twice, whatever the capitals', async () => {
    await join()
    expect(await codeOf(join({ p_name: 'SAM LEE' }))).toBe('NAME_TAKEN')
  })
  it('rejects bad details', async () => {
    for (const bad of [{ p_name: ' ' }, { p_name: null }, { p_name: 'x'.repeat(61) }, { p_position: 'Coach' },
      { p_position: null }, { p_skill: 'pro' }, { p_skill: null }, { p_nickname: 'x'.repeat(31) }, { p_fun_fact: 'x'.repeat(141) }]) {
      expect(await codeOf(join(bad)), JSON.stringify(bad)).toBe('BAD_INPUT')
    }
    expect(await codeOf(join({ p_slug: 'nope' }))).toBe('NOT_FOUND')
  })
  it('stops at 100 signups', async () => {
    for (let i = 0; i < 95; i++) await join({ p_name: `Extra ${i}` })
    expect(await codeOf(join())).toBe('FULL')
  })
  it('gives back the places and names of declined signups', async () => {
    const d = await setup(db, { slug: 'other', players: 5 })
    const joinOther = (p_name) => join({ p_slug: 'other', p_name })
    const setStatus = (p_player_ids, p_status) => admin(d, 'admin_set_player_status', { p_player_ids, p_status })
    const fakes = []
    for (let i = 0; i < 95; i++) fakes.push(await joinOther(i ? `Fake ${i}` : 'Sam Lee'))
    expect(await codeOf(joinOther('Real Rita'))).toBe('FULL')
    await setStatus(fakes, 'declined')
    const sam = await joinOther('sam lee')
    expect(await codeOf(joinOther('Sam Lee'))).toBe('NAME_TAKEN')
    // The declined one can only come back under another name.
    expect(await codeOf(setStatus([fakes[0]], 'approved'))).toBe('NAME_TAKEN')
    await admin(d, 'admin_edit_player', { p_player_id: fakes[0], p_name: 'Sam B Lee', p_position: 'GK', p_skill: 'casual' })
    await setStatus([fakes[0], sam], 'approved')
    const names = (await d.state()).players.map((p) => p.name)
    expect(names).toEqual(expect.arrayContaining(['sam lee', 'Sam B Lee']))
    expect(names).not.toContain('Fake 1')
  })
})

describe('starting', () => {
  it.each([
    { teams: 4, squad: 9, players: 36, picks: 32 },
    { teams: 3, squad: 7, players: 30, picks: 18 }, // extra players become reserves
    { teams: 4, squad: 9, players: 26, picks: 22 }, // too few: squads differ by one
    { teams: 2, squad: 5, players: 10, picks: 8 },
    { teams: 5, squad: 8, players: 40, picks: 35 },
  ])('makes a fair snake order: $teams teams of $squad from $players players', async ({ picks, ...format }) => {
    const d = await setup(db, format)
    await d.start()
    const s = await d.state()
    expect(s.picks).toHaveLength(picks)
    const order = [...s.teams].sort((a, b) => a.draftOrder - b.draftOrder).map((t) => t.id)
    const expected = []
    for (let round = 0; expected.length < picks; round++) expected.push(...(round % 2 ? [...order].reverse() : order))
    expect(s.picks.map((p) => p.teamId)).toEqual(expected.slice(0, picks))
    const sizes = order.map((id) => s.picks.filter((p) => p.teamId === id).length)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
    expect(Math.max(...sizes)).toBeLessThanOrEqual(format.squad - 1)
  })
  it('needs captains and players, and only starts once', async () => {
    const d = await setup(db, { players: 4 })
    expect(await codeOf(d.start())).toBe('NEED_PLAYERS')
    const e = await setup(db, { slug: 'two' })
    const [team] = (await e.state()).teams
    await admin(e, 'admin_set_captain', { p_team_id: team.id, p_player_id: null })
    expect(await codeOf(e.start())).toBe('NEED_CAPTAINS')
    await admin(e, 'admin_set_captain', { p_team_id: team.id, p_player_id: e.ids[0] })
    await e.start()
    expect(await codeOf(e.start())).toBe('DRAFT_STARTED')
  })
  it('closes signups and setup changes', async () => {
    const d = await setup(db)
    await d.start()
    const { teams } = await d.state()
    expect(await codeOf(call(db, 'register_player', { p_slug: 'cup', p_name: 'Late Larry', p_position: 'GK', p_skill: 'casual' }))).toBe('SIGNUPS_CLOSED')
    expect(await codeOf(admin(d, 'admin_set_captain', { p_team_id: teams[0].id, p_player_id: d.pool[0] }))).toBe('DRAFT_STARTED')
    expect(await codeOf(admin(d, 'admin_set_player_status', { p_player_ids: [d.pool[0]], p_status: 'declined' }))).toBe('DRAFT_STARTED')
  })
})
