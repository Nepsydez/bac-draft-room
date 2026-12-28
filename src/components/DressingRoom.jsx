import { shortName } from '../lib/draft.js'
import { useGlide } from '../lib/motion.js'
import { positionText, shortPosition } from '../lib/players.js'
import Shirt from './Shirt.jsx'

// Everyone who hasn't been picked, as club shirts hanging on their pegs. Your own shirt
// comes first, if this phone knows who you are.
export default function DressingRoom({ players, you, selected, onSelect, title, empty }) {
  const pegs = useGlide(players.length)
  const list = [...players].sort((a, b) => (b.id === you) - (a.id === you))
  return (
    <section className="panel" aria-label={title}>
      <div className="panel-head"><h2>{title} <span className="count">{players.length}</span></h2></div>
      {!players.length && <p className="muted empty">{empty}</p>}
      <ul className="pegs" ref={pegs}>
        {list.map((p) => (
          <li key={p.id} data-key={p.id} className={p.id === you ? 'you' : undefined}>
            <button type="button" aria-pressed={selected === p.id} onClick={() => onSelect(selected === p.id ? null : p.id)}>
              <Shirt name={p.name} number={shortPosition[p.position]} />
              <b aria-hidden="true">{p.id === you ? 'You' : shortName(p.name)}</b>
              <span className="sr">{p.name}, {positionText(p)}{p.id === you && ', you'}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
