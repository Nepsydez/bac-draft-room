import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { still } from '../lib/motion.js'
import { inkOn } from '../lib/draft.js'
import Court from './Court.jsx'
import Shirt from './Shirt.jsx'

// Every team's line-up side by side, like cards you can swipe through. It follows the
// draft on its own until you choose a team ("pinned").
export default function Squads({ rosters, focus, pinned, onPin, onClock, mine, you, incoming, onPlayer }) {
  const track = useRef(null), tabs = useRef(null), settle = useRef(null)
  const at = useRef(null) // the team in view
  const byHand = useRef(false) // so our own scrolling isn't taken for a swipe
  const [width, setWidth] = useState(0)
  const order = rosters.map((t) => t.id).join()

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    watch.observe(track.current)
    return () => { watch.disconnect(); clearTimeout(settle.current) }
  }, [])

  // Goes to the team in focus, one page at a time: a jump across several teams starts next
  // door. It runs again when teams change places, which happens once the draft order is known,
  // and when the squads come into view, since nothing can scroll while it's hidden.
  useLayoutEffect(() => {
    if (!width) return
    const page = (id) => rosters.findIndex((t) => t.id === id)
    const el = track.current, to = Math.max(0, page(focus)), from = page(at.current)
    const moved = from >= 0 && from !== to
    const behavior = moved && !still() ? 'smooth' : 'instant'
    at.current = focus
    byHand.current = false
    if (moved) el.scrollLeft = (to + Math.sign(from - to)) * width
    el.scrollTo({ left: to * width, behavior })
    // The tabs keep the same team in the middle. They're a row on phones and a column on laptops.
    const list = tabs.current, tab = list.children[to]
    list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2, top: tab.offsetTop - (list.clientHeight - tab.offsetHeight) / 2, behavior })
  }, [focus, order, width])

  const onScroll = () => {
    clearTimeout(settle.current)
    settle.current = setTimeout(() => {
      const team = rosters[Math.round(track.current.scrollLeft / Math.max(1, width))]
      if (byHand.current && team && team.id !== at.current) {
        at.current = team.id
        onPin(team.id)
      }
      byHand.current = false
    }, 120)
  }
  const grab = () => { byHand.current = true }

  return (
    <section className="squads" aria-label="Squads">
      <div className="team-list">
        <div className="panel-head">
          <h2>Squads</h2>
          {pinned && onClock && <button type="button" className="btn tiny primary" onClick={() => onPin(null)}>Back to live</button>}
        </div>
        <ul className="teams" ref={tabs}>
          {rosters.map((t) => (
            <TeamTab key={t.id} team={t} current={t.id === focus} live={onClock?.teamId === t.id} mine={t.id === mine} onPin={() => onPin(t.id)} />
          ))}
        </ul>
      </div>
      <div className="courts" ref={track} onScroll={onScroll} onPointerDown={grab} onTouchStart={grab} onWheel={grab}>
        {rosters.map((t) => <Court key={t.id} team={t} you={you} incoming={incoming} onPlayer={onPlayer} inert={t.id !== focus} />)}
      </div>
    </section>
  )
}

function TeamTab({ team, current, live, mine, onPin }) {
  const have = team.picks.length + (team.captain ? 1 : 0)
  return (
    <li data-team={team.id} style={{ '--team': team.colour, '--ink': inkOn(team.colour) }}>
      <button type="button" className={`team-tab${live ? ' live' : ''}`} aria-pressed={current} onClick={onPin}>
        <Shirt colour={team.colour} />
        <span>
          <strong>{team.name}</strong>
          <small>{live ? 'Picking now' : `${mine ? 'Your team, ' : ''}${have} of ${team.size}`}</small>
        </span>
        <i className="pips" aria-hidden="true">{Array.from({ length: Math.min(10, team.size) }, (_, i) => <i key={i} className={i < have * Math.min(1, 10 / team.size) ? 'on' : undefined} />)}</i>
      </button>
    </li>
  )
}
