import { useState } from 'react'
import { positions, shortPosition, skills } from '../lib/players.js'
import { useGlide } from '../lib/motion.js'
import Icon from './Icon.jsx'
import { ErrorText, Position, Skill } from './ui.jsx'

const rank = Object.fromEntries(skills.map(([id], i) => [id, -i]))

// The list a captain picks from, strongest first. "needs" are positions their squad
// doesn't have yet, and "empty" says why there's nobody left to pick.
export default function PlayerPool({ players, wishlist, selected, onSelect, needs = [], title, empty }) {
  const [search, setSearch] = useState(null) // null while the search box is closed
  const [filter, setFilter] = useState('all')
  const wished = wishlist ? wishlist.ids.map((id) => players.find((p) => p.id === id)).filter(Boolean) : []
  const showing = filter === 'wishlist' && !wishlist ? 'all' : filter
  const needle = (search ?? '').trim().toLowerCase()
  const inOrder = [...players].sort((a, b) => (rank[a.skill] ?? 0) - (rank[b.skill] ?? 0))
  const list = (showing === 'wishlist' ? wished : inOrder).filter((p) =>
    (showing === 'all' || showing === 'wishlist' || p.position === showing || p.position2 === showing) &&
    (!needle || `${p.name} ${p.nickname ?? ''}`.toLowerCase().includes(needle)))
  const rows = useGlide(`${players.length} ${wishlist?.ids}`)
  const button = (id, content, title, label) => (
    <button key={id} type="button" className="filter" title={title} aria-label={label} aria-pressed={showing === id} onClick={() => setFilter(id)}>{content}</button>
  )

  return (
    <section className="panel" aria-label={title}>
      <div className="panel-head"><h2>{title} <span className="count">{players.length}</span></h2></div>
      <div className="filters" role="group" aria-label="Filter players">
        <button type="button" className="filter find" aria-label="Search by name" aria-expanded={search !== null} onClick={() => setSearch(search === null ? '' : null)}>
          <Icon name={search === null ? 'search' : 'close'} />
        </button>
        {button('all', 'All')}
        {wishlist && button('wishlist', <><Icon name="star" filled />{wished.length}</>, 'Wishlist', `Wishlist, ${wished.length}`)}
        {positions.map(([id, name]) => button(id, <>{shortPosition[id]}{needs.includes(id) && <i className="dot" />}</>, needs.includes(id) ? `${name}: your squad has none yet` : name))}
      </div>
      {search !== null && <input type="search" autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search by name" />}
      {wishlist && <ErrorText>{wishlist.error}</ErrorText>}
      {showing === 'wishlist' && <p className="hint">Best first. If your time runs out, you get the top player who’s still available.</p>}
      {list.length === 0 && (
        <p className="muted empty">
          {!players.length ? empty : showing === 'wishlist' && !wished.length ? 'Tap the star next to a player to add them here.' : 'No players match.'}
        </p>
      )}
      <ul className="pool" ref={rows}>
        {list.map((p, i) => {
          const starred = wishlist?.ids.includes(p.id)
          return (
            <li key={p.id} data-key={p.id} className={selected === p.id ? 'selected' : undefined}>
              {/* Pressing Enter on a player moves on to the Draft button. */}
              <button type="button" className="who" aria-pressed={selected === p.id} onClick={(e) => onSelect(selected === p.id ? null : p.id, e.detail === 0)}>
                <Position id={p.position} also={p.position2} />
                <span className="who-name">
                  <strong>{p.name}</strong>
                  {p.nickname && <em>“{p.nickname}”</em>}
                </span>
                {p.skill && <Skill level={p.skill} />}
              </button>
              {showing === 'wishlist' && !needle && (
                <>
                  <button type="button" className="icon" disabled={i === 0} aria-label={`Move ${p.name} up`} onClick={() => wishlist.swap(p.id, list[i - 1].id)}><Icon name="up" /></button>
                  <button type="button" className="icon" disabled={i === list.length - 1} aria-label={`Move ${p.name} down`} onClick={() => wishlist.swap(p.id, list[i + 1].id)}><Icon name="down" /></button>
                </>
              )}
              {wishlist && (
                <button type="button" className="icon star" aria-pressed={starred} aria-label={`${p.name} on my wishlist`} onClick={() => wishlist.toggle(p.id)}>
                  <Icon name="star" filled={starred} />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
