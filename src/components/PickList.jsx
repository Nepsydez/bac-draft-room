import { inRows } from '../lib/draft.js'
import { useGlide } from '../lib/motion.js'
import Shirt from './Shirt.jsx'

// Every pick so far, newest first. Once the draft is over it's told from the start, and
// on a laptop each round is a row (or two, when there are a lot of teams).
export default function PickList({ made, player, team, onPlayer, done }) {
  const list = useGlide(made.length)
  return (
    <section className="panel" aria-label={done ? 'How it went' : 'Picks so far'}>
      <div className="panel-head"><h2>{done ? 'How it went' : 'Picks'} <span className="count">{made.length}</span></h2></div>
      {made.length === 0 && <p className="muted empty">Picks show up here, newest first.</p>}
      <ol className="picks" ref={list} reversed={!done} style={{ '--across': inRows(Object.keys(team).length) }}>
        {(done ? made : [...made].reverse()).map((p) => (
          <li key={p.pickNo} data-key={p.pickNo}>
            <button type="button" onClick={() => onPlayer(p.playerId)}>
              <Shirt number={p.pickNo} colour={team[p.teamId].colour} />
              <span>
                <strong>{player[p.playerId]?.name}</strong>
                <span className="muted">{team[p.teamId].name}{p.by === 'auto' && ', auto-pick'}{p.by === 'admin' && ', by the admin'}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
