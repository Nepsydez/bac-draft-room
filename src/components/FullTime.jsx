import { useLayoutEffect } from 'react'
import { inRows } from '../lib/draft.js'
import { positionText } from '../lib/players.js'
import Court from './Court.jsx'

// The finished squads: a line-up on the pitch, and a list to read or print. "incoming" is
// the last player picked, whose shirt is still in the air.
export default function FullTime({ rosters, mine, you, incoming, onPlayer }) {
  const order = [...rosters].sort((a, b) => (b.id === mine) - (a.id === mine))
  // It starts at the top, however far down you were during the draft.
  useLayoutEffect(() => { scrollTo(0, 0) }, [])
  return (
    <section className="full-time" aria-label="Final squads" style={{ '--across': inRows(rosters.length) }}>
      {order.map((t) => (
        <div key={t.id} className="squad">
          <Court team={t} you={you} incoming={incoming} onPlayer={onPlayer} />
          <ol>
            {t.captain && <li className={t.captain.id === you ? 'you' : undefined}><b>C</b><span><strong>{t.captain.name}</strong> <span className="muted">{positionText(t.captain)}</span></span></li>}
            {t.picks.map((p) => (
              <li key={p.pickNo} className={p.playerId === you ? 'you' : undefined}><b>{p.pickNo}</b><span><strong>{p.player?.name}</strong> <span className="muted">{positionText(p.player ?? {})}</span></span></li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  )
}
