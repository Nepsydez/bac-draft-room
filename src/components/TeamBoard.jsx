import { positionText } from '../lib/players.js'

export default function TeamBoard({ rosters, onClock, myTeam }) {
  return (
    <section className="panel" aria-label="Teams">
      <h2>Teams</h2>
      <div className="board">
        {rosters.map((t) => (
          <article key={t.id} className={`squad${onClock?.teamId === t.id ? ' on-clock' : ''}`} style={{ '--team': t.colour }}>
            <header>
              <h3>{t.name}{t.id === myTeam && <span className="tag">You</span>}</h3>
              <span className="count">{t.picks.length + (t.captain ? 1 : 0)}/{t.size}</span>
            </header>
            <ol>
              <li>{t.captain ? <>{t.captain.name} <span className="muted">Captain</span></> : <span className="muted">Captain to be chosen</span>}</li>
              {t.picks.map((p) => <li key={p.pickNo}>{p.player?.name} <span className="muted">{positionText(p.player ?? {})}</span></li>)}
            </ol>
          </article>
        ))}
      </div>
    </section>
  )
}
