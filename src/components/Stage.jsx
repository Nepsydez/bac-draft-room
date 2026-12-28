import { useEffect, useRef } from 'react'
import { inkOn, stretchFor } from '../lib/draft.js'
import { still } from '../lib/motion.js'
import { play } from '../lib/sound.js'
import { useCountdown } from '../lib/useCountdown.js'
import OrderReveal from './OrderReveal.jsx'
import PickClock from './PickClock.jsx'

// The top of the room: whose pick it is, how long is left, and who's next. The team on
// the clock takes it over in its own colour.
export default function Stage({ state, info, show }) {
  const { draft, teams, players, me } = state
  const { onClock, team, player, last, upcoming, myTurnIn } = info
  const clock = useCountdown(state)
  const lastSeconds = clock.phase === 'running' && clock.left <= 5000 ? Math.ceil(clock.left / 1000) : 0
  useEffect(() => { if (lastSeconds) play('tick') }, [lastSeconds])

  // During a walkout the stage still belongs to the team that just picked.
  const signing = show.kind === 'pick' ? last : null
  const now = signing ?? onClock
  const t = now && team[now.teamId]
  const wipe = useRef({})
  if (t && wipe.current.pickNo !== now.pickNo + !!signing) wipe.current = { pickNo: now.pickNo + !!signing, colour: t.colour, was: wipe.current.colour ?? t.colour }

  if (show.kind === 'order') {
    return <section className="stage show bleed"><OrderReveal teams={teams} players={players} shown={show.shown} /></section>
  }
  if (!t) {
    const done = draft.status === 'done'
    return (
      <section className="stage waiting" aria-live="polite">
        <h1>{done ? 'Full time.' : draft.name}</h1>
        <p>{done ? 'The draft is done. Here are the final squads.'
          : me.teamId ? 'Star the players you want before the draft starts.' : 'The draft hasn’t started yet. Keep this page open and it will begin by itself.'}</p>
      </section>
    )
  }
  const mine = myTurnIn === 0 && !signing
  const paused = draft.status === 'paused' && !signing
  const ink = inkOn(t.colour)
  const flip = lastSeconds % 2 === 1 && !still() // the colours swap on every tick of the last five seconds
  const mood = [mine && 'mine', mine && clock.phase === 'running' && 'go', paused && 'held'].filter(Boolean).join(' ')
  const lastPick = last && `${team[last.teamId].name} ${last.by === 'auto' ? 'auto-picked' : 'picked'} ${player[last.playerId]?.name}`
  const title = paused ? 'Paused' : mine ? 'Your pick' : t.name
  return (
    <section className={`stage live bleed ${mood}`}
      style={{ '--team': flip ? ink : t.colour, '--ink': flip ? t.colour : ink, '--was': wipe.current.was }}>
      <i key={wipe.current.pickNo} className="wipe" aria-hidden="true" />
      <div className="stage-text">
        <p>{paused ? `${mine ? 'Your' : t.name} pick, once the admin restarts the clock` : `Pick ${now.pickNo} of ${state.picks.length}, round ${Math.ceil(now.pickNo / teams.length)}`}</p>
        <h1 key={title} style={{ fontStretch: `${stretchFor(title)}%` }}>{title}</h1>
      </div>
      <PickClock clock={clock} colour={t.colour} yarn={flip ? t.colour : ink} />
      <div className="news">
        <p aria-live="polite">{lastPick ?? `Draft order: ${info.rosters.map((r) => r.name).join(', ')}`}</p>
        {onClock && (signing || upcoming.length > 0) && (
          <p className="queue"><span>Next</span>
            {(signing ? [onClock, ...upcoming] : upcoming).slice(0, Math.min(5, teams.length)).map((p) => (
              <span key={p.pickNo} className="chip" style={{ '--team': team[p.teamId].colour, '--ink': inkOn(team[p.teamId].colour) }}>{p.teamId === me.teamId ? 'You' : team[p.teamId].name}</span>
            ))}
          </p>
        )}
      </div>
    </section>
  )
}
