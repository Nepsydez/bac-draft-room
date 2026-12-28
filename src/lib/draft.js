// Works out what the draft room needs to show from the state the database sends.
export function describe({ draft, teams, players, picks, me }) {
  const player = Object.fromEntries(players.map((p) => [p.id, p]))
  const team = Object.fromEntries(teams.map((t) => [t.id, t]))
  const gone = new Set([...teams.map((t) => t.captainId), ...picks.map((p) => p.playerId)])
  const available = players.filter((p) => !gone.has(p.id) && (p.status ?? 'approved') === 'approved')

  const made = picks.filter((p) => p.playerId)
  const onClock = picks.find((p) => p.pickNo === draft.currentPick) ?? null
  const upcoming = onClock ? picks.filter((p) => p.pickNo > onClock.pickNo) : []
  const myNext = onClock && picks.find((p) => p.pickNo >= onClock.pickNo && p.teamId === me.teamId)

  // In draft order once it's known, otherwise in the order the admin sees.
  const order = [...teams].sort((a, b) => (a.draftOrder ?? a.slot) - (b.draftOrder ?? b.slot))
  const rosters = order.map((t) => ({
    ...t,
    captain: player[t.captainId] ?? null,
    picks: made.filter((p) => p.teamId === t.id).map((p) => ({ ...p, player: player[p.playerId] })),
    size: picks.length ? 1 + picks.filter((p) => p.teamId === t.id).length : draft.squadSize,
  }))

  return {
    player, team, available, made, onClock, upcoming, rosters,
    last: made.at(-1) ?? null,
    myNext: myNext || null,
    round: onClock ? Math.ceil(onClock.pickNo / teams.length) : null,
    // 0 when it's my turn, 1 when I'm next, and null when I have no picks left.
    myTurnIn: myNext ? myNext.pickNo - onClock.pickNo : null,
  }
}

// Which tab a phone shows: the one you tapped, as long as it's still there. Full time always
// opens on the squads, whatever you were looking at before.
export const openTab = (tabs, tapped, { done, captain }) => (tapped?.done === done && tabs.includes(tapped.id) ? tapped.id : done || !captain ? 'teams' : 'players')

// How many teams to put side by side on a laptop: all of them, or half when it's crowded.
export const inRows = (teams) => (teams > 5 ? Math.ceil(teams / 2) : teams)

// Where the clock is right now. "now" is server time in milliseconds.
export function readClock(draft, teamCount, now) {
  const full = 1000 * (draft.currentPick <= teamCount ? draft.firstPickSeconds : draft.pickSeconds)
  if (draft.status === 'paused') return { phase: 'paused', left: draft.pausedMs, part: Math.min(1, draft.pausedMs / full) }
  if (draft.status !== 'live') return { phase: 'off', left: 0, part: 0 }
  // Between picks, "left" is the wait until the next clock starts.
  if (now < draft.turnStartsAt) return { phase: 'reveal', left: draft.turnStartsAt - now, part: 1 }
  const left = Math.max(0, draft.turnEndsAt - now)
  return { phase: left > 0 ? 'running' : 'over', left, part: Math.min(1, left / full) }
}

const ORDER_MS = 8000 // these two match the waits in supabase/migrations/0002_functions.sql
const REVEAL_MS = 3000
const PARTY_MS = 5000

// The moment the room is showing off right now, and when that next changes.
// It depends only on server time, so every screen shows the same thing.
export function showAt({ draft, teams, picks }, now) {
  const last = picks.filter((p) => p.playerId).at(-1)
  if (last) {
    const over = last.at + REVEAL_MS
    if (now < over) return { kind: 'pick', until: over }
    if (draft.status === 'done' && now < over + PARTY_MS) return { kind: 'done', until: over + PARTY_MS }
    return { kind: null, until: null }
  }
  // Skipped when a pause cut into the first pick, because everyone knows the order by then.
  const fullClock = draft.turnEndsAt - draft.turnStartsAt >= 1000 * draft.firstPickSeconds - 5
  if (draft.status !== 'live' || now >= draft.turnStartsAt || !fullClock) return { kind: null, until: null }
  // Teams appear one at a time, last place first, leaving three seconds to take it in.
  const first = draft.turnStartsAt - ORDER_MS + 1000
  const gap = (ORDER_MS - 4000) / teams.length
  const shown = Math.min(teams.length, Math.max(0, Math.floor((now - first) / gap) + 1))
  return { kind: 'order', shown, until: shown < teams.length ? first + shown * gap : draft.turnStartsAt }
}

// Who has the draft open, from Supabase's list of devices. A phone and a laptop
// with the same captain link both count as that captain.
export function readCrowd(devices) {
  const captains = {}
  for (const tabs of Object.values(devices)) {
    for (const { teamId, ready } of tabs) {
      if (teamId) captains[teamId] = ready || captains[teamId] === 'ready' ? 'ready' : 'here'
    }
  }
  return { count: Object.keys(devices).length, captains }
}

// The name for the back of a shirt: the surname, or the first name if that won't fit.
export function shirtName(name) {
  const parts = name.trim().split(/\s+/)
  const surname = parts.at(-1)
  return surname.length <= 12 ? surname : parts[0].slice(0, 12)
}

// A short name for tight places: "Kofi M."
export function shortName(name) {
  const [first, ...rest] = name.trim().split(/\s+/)
  return rest.length ? `${first} ${[...rest.at(-1)][0].toUpperCase()}.` : first
}

// Black or white, whichever stands out more on a team's colour.
export function inkOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return (light + 0.05) / 0.05 > 1.05 / (light + 0.05) ? '#000000' : '#ffffff'
}

// Letters get narrower as a name gets longer, so every name fills its line.
export const stretchFor = (text) => (text.length <= 9 ? 125 : text.length <= 15 ? 100 : 75)

export function teamsCsv(rosters, positionText) {
  // A leading ' stops spreadsheets from treating a name like "=1+1" as a formula.
  const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`
  const rows = [['Team', 'Player', 'Role', 'Position', 'Pick']]
  for (const t of rosters) {
    if (t.captain) rows.push([t.name, t.captain.name, 'Captain', positionText(t.captain), ''])
    for (const p of t.picks) rows.push([t.name, p.player.name, 'Player', positionText(p.player), p.pickNo])
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n')
}
