import { describe as group, expect, it } from 'vitest'
import { describe, readClock, teamsCsv } from '../src/lib/draft.js'

const player = (id, extra) => ({ id, name: `Player ${id}`, position: 'Forward', ...extra })
const state = {
  draft: { status: 'live', squadSize: 3, currentPick: 3, firstPickSeconds: 30, pickSeconds: 15, turnStartsAt: 1000, turnEndsAt: 16000 },
  me: { isAdmin: false, teamId: 'b' },
  teams: [
    { id: 'a', slot: 1, name: 'Team A', captainId: 1, draftOrder: 2 },
    { id: 'b', slot: 2, name: 'Team B', captainId: 2, draftOrder: 1 },
  ],
  players: [1, 2, 3, 4, 5, 6, 7].map((id) => player(id)),
  picks: [
    { pickNo: 1, teamId: 'b', playerId: 3 }, { pickNo: 2, teamId: 'a', playerId: 4 },
    { pickNo: 3, teamId: 'a', playerId: null }, { pickNo: 4, teamId: 'b', playerId: null },
  ],
}

group('what the room shows', () => {
  it('knows who is picking, who is left and when my turn is', () => {
    const d = describe(state)
    expect(d.available.map((p) => p.id)).toEqual([5, 6, 7])
    expect(d.onClock.teamId).toBe('a')
    expect(d.last.playerId).toBe(4)
    expect(d.round).toBe(2)
    expect(d.myTurnIn).toBe(1)
    expect(d.rosters.map((t) => [t.id, t.picks.length, t.size])).toEqual([['b', 1, 3], ['a', 1, 3]])
  })
  it('has no turn for viewers, or once my picks are done', () => {
    expect(describe({ ...state, me: { teamId: null } }).myTurnIn).toBe(null)
    const lastPick = { ...state, me: { teamId: 'a' }, draft: { ...state.draft, currentPick: 4 } }
    expect(describe(lastPick).myTurnIn).toBe(null)
  })
  it('leaves unapproved players out for the admin', () => {
    const players = [player(1, { status: 'approved' }), player(8, { status: 'pending' }), player(9, { status: 'approved' })]
    expect(describe({ ...state, players, picks: [] }).available.map((p) => p.id)).toEqual([9])
  })
})

group('the clock on screen', () => {
  const at = (now, draft) => readClock({ ...state.draft, ...draft }, 2, now)
  it('waits, runs, then stops at zero', () => {
    expect(at(0)).toMatchObject({ phase: 'reveal', left: 1000 })
    expect(at(8500)).toEqual({ phase: 'running', left: 7500, part: 0.5 })
    expect(at(16500)).toMatchObject({ phase: 'over', left: 0 })
  })
  it('measures against the 30 second clock on first picks, and holds while paused', () => {
    expect(at(1000, { currentPick: 2, turnEndsAt: 31000 }).part).toBe(1)
    expect(at(99999, { status: 'paused', pausedMs: 5000 })).toEqual({ phase: 'paused', left: 5000, part: 1 / 3 })
  })
})

group('the spreadsheet', () => {
  it('lists every squad and makes odd names safe', () => {
    const players = state.players.map((p) => (p.id === 3 ? { ...p, name: '=SUM("x")' } : p))
    const csv = teamsCsv(describe({ ...state, players }).rosters, (p) => p.position).split('\r\n')
    expect(csv).toHaveLength(5)
    expect(csv[1]).toBe('"Team B","Player 2","Captain","Forward",""')
    expect(csv[2]).toBe(`"Team B","'=SUM(""x"")","Player","Forward","1"`)
  })
})
