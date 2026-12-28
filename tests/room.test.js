import { describe as group, expect, it } from 'vitest'
import { describe, inkOn, inRows, openTab, readClock, readCrowd, shirtName, showAt, teamsCsv } from '../src/lib/draft.js'
import { designs } from '../src/lib/knit.js'
import { kits } from '../src/lib/kits.js'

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
  it('opens full time on the squads, whatever you had tapped', () => {
    const during = ['players', 'teams', 'picks'], after = ['teams', 'picks'] // nobody left, so no reserves
    const viewer = { done: false, captain: false }, captain = { done: false, captain: true }
    expect([openTab(during, null, viewer), openTab(during, null, captain)]).toEqual(['teams', 'players'])
    for (const id of during) {
      expect(openTab(during, { id, done: false }, captain)).toBe(id)
      expect(openTab(after, { id, done: false }, { ...captain, done: true })).toBe('teams')
    }
    expect(openTab(after, { id: 'picks', done: true }, { ...viewer, done: true })).toBe('picks')
    // Undo the last pick, and you're back where you were.
    expect(openTab(during, { id: 'picks', done: false }, captain)).toBe('picks')
    // Reserves can disappear while you're looking at them.
    expect(openTab(after, { id: 'players', done: true }, { ...viewer, done: true })).toBe('teams')
  })
  it('lines up the final squads without leaving one on its own', () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9, 10].map(inRows)).toEqual([2, 3, 4, 5, 3, 4, 4, 5, 5])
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

group('the show', () => {
  const at = (now, { made = 0, ...draft } = {}) => showAt({
    ...state,
    draft: { ...state.draft, currentPick: made + 1, turnStartsAt: 8000, turnEndsAt: 38000, ...draft },
    picks: state.picks.map((p, i) => ({ ...p, playerId: i < made ? i + 3 : null, at: i < made ? 10000 * (i + 1) : null })),
  }, now)
  it('reveals the draft order one team at a time', () => {
    expect(at(500)).toEqual({ kind: 'order', shown: 0, until: 1000 })
    expect(at(1000)).toEqual({ kind: 'order', shown: 1, until: 3000 })
    expect(at(3000)).toEqual({ kind: 'order', shown: 2, until: 8000 })
    expect(at(8000).kind).toBe(null)
  })
  it('does not repeat the order after a pause, or before the draft', () => {
    expect(at(6000, { turnEndsAt: 20000 }).kind).toBe(null)
    expect(at(6000, { status: 'paused', turnStartsAt: null, turnEndsAt: null }).kind).toBe(null)
    expect(at(6000, { status: 'signup', turnStartsAt: null, turnEndsAt: null }).kind).toBe(null)
  })
  it('shows each pick for three seconds, and not again after an undo', () => {
    expect(at(20100, { made: 2 })).toEqual({ kind: 'pick', until: 23000 })
    expect(at(23000, { made: 2 }).kind).toBe(null)
    expect(at(30500, { made: 1, turnStartsAt: 33000, turnEndsAt: 48000 }).kind).toBe(null)
  })
  it('shows the last pick, then celebrates, then stops', () => {
    const done = { made: 4, status: 'done', currentPick: null, turnStartsAt: null, turnEndsAt: null }
    expect(at(41000, done).kind).toBe('pick')
    expect(at(43000, done)).toEqual({ kind: 'done', until: 48000 })
    expect(at(48000, done).kind).toBe(null)
  })
})

group('the lobby', () => {
  it('counts devices, and calls a captain ready if any of theirs is', () => {
    expect(readCrowd({})).toEqual({ count: 0, captains: {} })
    expect(readCrowd({
      phone: [{ teamId: 'a', ready: true }], laptop: [{ teamId: 'a', ready: false }],
      other: [{ teamId: 'b', ready: false }, { teamId: 'b', ready: false }], fan: [{ teamId: null }],
    })).toEqual({ count: 4, captains: { a: 'ready', b: 'here' } })
  })
})

group('the shirt', () => {
  it('fits the name', () => {
    expect(['Dev Patel', 'Pelé', 'Leo Maximilian-Featherstonehaugh'].map(shirtName)).toEqual(['Patel', 'Pelé', 'Leo'])
  })
  it('stays readable on every team colour', () => {
    const light = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
    for (const colour of Object.keys(kits)) expect(contrast(colour, inkOn(colour)), colour).toBeGreaterThan(4.5)
    expect([inkOn('#ffffff'), inkOn('#000000')]).toEqual(['#000000', '#ffffff'])
  })
})

group('the scarves', () => {
  it('have a real colour for every stitch', () => {
    const plans = [designs.strip({ width: 1280, height: 18 }), ...Object.keys(kits).map((colour) => designs.clock({ width: 390, height: 24, colour }))]
    for (const { cols, rows, chart } of plans) {
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) expect(chart(x, y)).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})
