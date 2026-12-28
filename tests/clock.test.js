import { beforeEach, describe, expect, it } from 'vitest'
import { call, codeOf, newDb, setup } from './helpers.js'

let db
beforeEach(async () => { db = await newDb() })

const clockMs = ({ draft }) => draft.turnEndsAt - draft.turnStartsAt
const leadMs = (s) => s.draft.turnStartsAt - s.serverNow

describe('the clock', () => {
  it('gives 30 seconds for each first pick, then 15, after a short reveal', async () => {
    const d = await setup(db, { teams: 2, players: 8 })
    await d.start()
    let s = await d.state()
    expect(leadMs(s)).toBeGreaterThan(7000) // captain order reveal
    const clocks = [clockMs(s)]
    for (const p of d.pool.slice(0, 3)) {
      await d.pick(p)
      s = await d.state()
      clocks.push(clockMs(s))
      expect(leadMs(s)).toBeGreaterThan(2000)
      expect(leadMs(s)).toBeLessThanOrEqual(3000)
    }
    expect(clocks).toEqual([30000, 30000, 15000, 15000])
  })
  it('refuses picks before the clock starts or after the grace second', async () => {
    const d = await setup(db)
    await d.start()
    const { pickNo, teamId } = await d.onClock()
    const go = () => call(db, 'make_pick', { p_secret: d.links[teamId], p_pick_no: pickNo, p_player_id: d.pool[0] })
    expect(await codeOf(go())).toBe('TOO_EARLY')
    await d.setTimeLeft(-1.1)
    expect(await codeOf(go())).toBe('TOO_LATE')
    await d.setTimeLeft(-0.3)
    expect(await codeOf(go())).toBe(null)
  })
  it('auto-picks only once, and only when time is really up', async () => {
    const d = await setup(db)
    await d.start()
    expect(await d.timeout(1)).toBe(false)
    await d.setTimeLeft(-0.3)
    expect(await d.timeout(1)).toBe(false)
    await d.setTimeLeft(-2)
    expect(await d.timeout(2)).toBe(false)
    expect(await d.timeout(1)).toBe(true)
    expect(await d.timeout(1)).toBe(false)
    const s = await d.state()
    expect(s.draft.currentPick).toBe(2)
    expect(s.picks[0].by).toBe('auto')
    expect(d.pool).toContain(s.picks[0].playerId)
  })
  it('auto-picks from the wishlist first, skipping players who are gone', async () => {
    const d = await setup(db, { teams: 2 })
    await d.start()
    await d.pick(d.pool[5])
    const { teamId } = await d.onClock()
    const captain = d.ids[0]
    await call(db, 'save_wishlist', { p_secret: d.links[teamId], p_player_ids: [captain, d.pool[5], d.pool[9], d.pool[2]] })
    await d.setTimeLeft(-2)
    await d.timeout(2)
    expect((await d.state()).picks[1].playerId).toBe(d.pool[9])
  })
  it('finishes a whole draft on auto-pick with nobody drafted twice', async () => {
    const d = await setup(db)
    await d.start()
    for (let n = 1; n <= 32; n++) {
      await d.setTimeLeft(-2)
      expect(await d.timeout(n)).toBe(true)
    }
    const s = await d.state()
    expect(s.draft).toMatchObject({ status: 'done', currentPick: null, turnEndsAt: null })
    expect(new Set(s.picks.map((p) => p.playerId))).toEqual(new Set(d.pool))
  })
})

describe('picking', () => {
  it('refuses wrong turns, wrong links and unavailable players', async () => {
    const d = await setup(db)
    await d.start()
    await d.pick(d.pool[0])
    await d.setTimeLeft(10)
    const { teamId } = await d.onClock()
    const s = await d.state()
    const other = s.teams.find((t) => t.id !== teamId)
    const go = (secret, player, no = 2) => codeOf(call(db, 'make_pick', { p_secret: secret, p_pick_no: no, p_player_id: player }))
    expect(await go(d.links[other.id], d.pool[1])).toBe('NOT_YOUR_TURN')
    expect(await go('made-up', d.pool[1])).toBe('BAD_LINK')
    expect(await go(null, d.pool[1])).toBe('BAD_LINK')
    expect(await go(d.admin, d.pool[1])).toBe('BAD_LINK')
    expect(await go(d.links[teamId], d.pool[1], 3)).toBe('PICK_CHANGED')
    expect(await go(d.links[teamId], d.pool[0])).toBe('PLAYER_TAKEN')
    expect(await go(d.links[teamId], d.ids[0])).toBe('PLAYER_TAKEN') // a captain
    expect(await go(d.links[teamId], null)).toBe('PLAYER_TAKEN')
    const elsewhere = await setup(db, { slug: 'other', players: 6 })
    expect(await go(d.links[teamId], elsewhere.pool[0])).toBe('PLAYER_TAKEN')
    expect((await d.state()).draft.currentPick).toBe(2)
  })
  it('treats a double tap as one pick', async () => {
    const d = await setup(db)
    await d.start()
    await d.setTimeLeft(10)
    const { teamId } = await d.onClock()
    const args = { p_secret: d.links[teamId], p_pick_no: 1, p_player_id: d.pool[0] }
    await call(db, 'make_pick', args)
    await call(db, 'make_pick', args)
    const s = await d.state()
    expect(s.picks.filter((p) => p.playerId)).toHaveLength(1)
    expect(s.draft.currentPick).toBe(2)
  })
})
