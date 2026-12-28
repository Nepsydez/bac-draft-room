import { useEffect } from 'react'
import { play } from '../lib/sound.js'
import { useCountdown } from '../lib/useCountdown.js'
import OrderReveal from './OrderReveal.jsx'
import PickClock from './PickClock.jsx'
import PickReveal from './PickReveal.jsx'

// The top of the room: whose pick it is, how long is left, and who's next.
export default function Stage({ state, info, show }) {
  const { draft, teams, players, me } = state
  const { onClock, team, player, last, upcoming, round, myTurnIn } = info
  const lastPick = last && `${team[last.teamId].name} ${last.by === 'auto' ? 'auto-picked' : 'picked'} ${player[last.playerId]?.name}`

  const clock = useCountdown(state)
  const lastSeconds = clock.phase === 'running' && clock.left <= 5000 ? Math.ceil(clock.left / 1000) : 0
  useEffect(() => { if (lastSeconds) play('tick') }, [lastSeconds])

  if (show.kind === 'order') {
    return <section className="stage live"><OrderReveal teams={teams} players={players} shown={show.shown} /></section>
  }
  const reveal = show.kind === 'pick' && player[last.playerId] &&
    <PickReveal key={last.pickNo} pick={last} player={player[last.playerId]} team={team[last.teamId]} />

  if (!onClock) {
    const done = draft.status === 'done'
    return (
      <section className="stage">
        <div className="stage-text" aria-live="polite">
          <h1>{done ? 'The draft is done.' : draft.name}</h1>
          <p>{done ? 'Here are the final squads.'
            : me.teamId ? 'Star the players you want before the draft starts.' : 'The draft hasn’t started yet. Keep this page open and it will begin by itself.'}</p>
        </div>
        {reveal}
      </section>
    )
  }
  const t = team[onClock.teamId]
  const mine = myTurnIn === 0
  return (
    <section className={`stage live${mine ? ' mine' : ''}${mine && clock.phase === 'running' ? ' go' : ''}`} style={{ '--team': t.colour }}>
      <PickClock clock={clock} />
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
      {reveal}
    </section>
  )
}
