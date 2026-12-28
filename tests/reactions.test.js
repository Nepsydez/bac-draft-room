import { beforeEach, describe, expect, it } from 'vitest'
import { call, codeOf, newDb, setup } from './helpers.js'

let db, d
beforeEach(async () => {
  db = await newDb()
  d = await setup(db, { teams: 2, squad: 4, players: 8 })
  await d.start()
  await d.pick(d.pool[0])
  await db.exec('delete from realtime.sent')
})

const react = (person, emoji = '🔥', pickNo = 1) =>
  call(db, 'react', { p_slug: 'cup', p_pick_no: pickNo, p_emoji: emoji, p_person: `device-${person}` })
const sent = async () => (await db.query('select * from realtime.sent')).rows
const aSecondLater = () => db.exec(`update public.drafts set reactions_sent_at = reactions_sent_at - interval '1 second'`)

describe('reactions', () => {
  it('counts one per device for each pick', async () => {
    expect((await react(1)).totals).toEqual({ '🔥': 1 })
    expect((await react(1, '👏')).totals).toEqual({ '🔥': 1 })
    expect((await react(2, '👏')).totals).toEqual({ '🔥': 1, '👏': 1 })
  })
  it('sends combined totals at most once a second, however many people tap', async () => {
    const replies = []
    for (let i = 0; i < 40; i++) replies.push(await react(i))
    expect(replies.filter((r) => r.shared)).toHaveLength(1)
    expect(await sent()).toEqual([{ payload: { pickNo: 1, totals: { '🔥': 1 } }, event: 'reactions', topic: 'room:cup', private: false }])
    await aSecondLater()
    expect(await react(7)).toEqual({ totals: { '🔥': 40 }, shared: true }) // asking again adds nothing
    expect((await sent())[1].payload.totals).toEqual({ '🔥': 40 })
  })
  it('does not make browsers reload the draft', async () => {
    const { version } = await d.state()
    await react(1)
    expect((await d.state()).version).toBe(version)
  })
  it('ignores picks that are not the newest, and does nothing when switched off', async () => {
    expect(await react(1, '🔥', 2)).toBe(null)
    await d.pick(d.pool[1])
    expect(await react(1, '🔥', 1)).toBe(null)
    await call(db, 'admin_set_reactions', { p_secret: d.admin, p_on: false })
    expect(await react(1, '🔥', 2)).toBe(null)
    await call(db, 'admin_set_reactions', { p_secret: d.admin, p_on: true })
    expect((await react(1, '🔥', 2)).totals).toEqual({ '🔥': 1 })
  })
  it('accepts only the five emoji and a sensible device id', async () => {
    expect(await codeOf(react(1, '💩'))).toBe('BAD_INPUT')
    expect(await codeOf(react(1, null))).toBe('BAD_INPUT')
    expect(await codeOf(react('x'.repeat(50)))).toBe('BAD_INPUT')
  })
  it('stops counting at 200 on one pick', async () => {
    await db.exec(`insert into public.reactions select draft_id, 1, 'device-bulk-' || n, '🐐' from public.picks, generate_series(1, 200) n where pick_no = 1`)
    expect((await react(1)).totals).toEqual({ '🐐': 200 })
  })
  it('forgets reactions when the pick is undone or the draft is reset', async () => {
    const count = async () => (await db.query('select count(*)::int n from public.reactions')).rows[0].n
    await react(1)
    await call(db, 'admin_undo', { p_secret: d.admin, p_pick_no: 1 })
    expect(await count()).toBe(0)
    await call(db, 'admin_pick', { p_secret: d.admin, p_pick_no: 1, p_player_id: d.pool[2] })
    await react(1)
    expect(await count()).toBe(1)
    await call(db, 'admin_reset', { p_secret: d.admin })
    expect(await count()).toBe(0)
  })
  it('still counts if the update cannot be sent', async () => {
    await db.exec('drop function realtime.send(jsonb, text, text, boolean)')
    expect((await react(1)).totals).toEqual({ '🔥': 1 })
  })
})

describe('pick times', () => {
  it('says when each pick was made, so screens can show it off together', async () => {
    const s = await d.state()
    expect(Math.abs(s.picks[0].at - s.serverNow)).toBeLessThan(5000)
    expect(s.draft.turnStartsAt - s.picks[0].at).toBeGreaterThanOrEqual(3000)
    expect(s.picks[1].at).toBe(null)
  })
})
