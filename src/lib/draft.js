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
    round: onClock ? Math.ceil(onClock.pickNo / teams.length) : null,
    // 0 when it's my turn, 1 when I'm next, and null when I have no picks left.
    myTurnIn: myNext ? myNext.pickNo - onClock.pickNo : null,
  }
}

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
