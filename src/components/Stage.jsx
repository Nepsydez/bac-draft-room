import PickClock from './PickClock.jsx'

// The top of the room: whose pick it is, how long is left, and who's next.
export default function Stage({ state, info }) {
  const { draft, teams, me } = state
  const { onClock, team, player, last, upcoming, round, myTurnIn } = info
  const lastPick = last && `${team[last.teamId].name} ${last.by === 'auto' ? 'auto-picked' : 'picked'} ${player[last.playerId]?.name}`

  if (!onClock) {
    const done = draft.status === 'done'
    return (
      <section className="stage">
        <div className="stage-text" aria-live="polite">
          <h1>{done ? 'The draft is done.' : draft.name}</h1>
          <p>{done ? 'Here are the final squads.'
            : me.teamId ? 'Star the players you want before the draft starts.' : 'The draft hasn’t started yet. Keep this page open and it will begin by itself.'}</p>
        </div>
      </section>
    )
  }
  const t = team[onClock.teamId]
  const mine = myTurnIn === 0
  return (
    <section className={`stage live${mine ? ' mine' : ''}`} style={{ '--team': t.colour }}>
      <PickClock state={state} />
      <div className="stage-text">
        <p className="muted">Pick {onClock.pickNo} of {state.picks.length}, round {round}</p>
        <h1>{mine ? 'Your pick' : t.name}</h1>
        <p aria-live="polite">{lastPick ?? `Draft order: ${info.rosters.map((r) => r.name).join(', ')}`}</p>
        {upcoming.length > 0 && (
          <p className="next"><span className="muted">Next</span>
            {upcoming.slice(0, Math.min(4, teams.length)).map((p) => (
              <span key={p.pickNo} className="chip" style={{ '--team': team[p.teamId].colour }}>{team[p.teamId].name}</span>
            ))}
          </p>
        )}
      </div>
    </section>
  )
}
