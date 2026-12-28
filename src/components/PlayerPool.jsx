import { useState } from 'react'
import { label, positionText, positions } from '../lib/players.js'
import { ErrorText } from './ui.jsx'

// Everyone still available. Captains can also star players and choose one to draft.
export default function PlayerPool({ players, wishlist, selected, onSelect, title, empty = 'No players here yet.' }) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const wished = wishlist ? wishlist.ids.map((id) => players.find((p) => p.id === id)).filter(Boolean) : []
  const showing = filter === 'wishlist' && wishlist ? 'wishlist' : filter === 'wishlist' ? 'all' : filter
  const needle = search.trim().toLowerCase()
  const list = (showing === 'wishlist' ? wished : players).filter((p) =>
    (showing === 'all' || showing === 'wishlist' || p.position === showing || p.position2 === showing) &&
    (!needle || `${p.name} ${p.nickname ?? ''}`.toLowerCase().includes(needle)))
  const filters = [['all', 'All'], ...(wishlist ? [['wishlist', `Wishlist ${wished.length}`]] : []), ...positions]

  return (
    <section className="panel" aria-label={title}>
      <h2>{title} <span className="count">{players.length}</span></h2>
      <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search by name" />
      <div className="filters" role="group" aria-label="Filter players">
        {filters.map(([id, text]) => (
          <button key={id} type="button" className="filter" aria-pressed={showing === id} onClick={() => setFilter(id)}>{text}</button>
        ))}
      </div>
      {wishlist && <ErrorText>{wishlist.error}</ErrorText>}
      {showing === 'wishlist' && <p className="hint">Best first. If your time runs out, you get the top player who’s still available.</p>}
      {list.length === 0 && (
        <p className="muted empty">
          {showing === 'wishlist' && !wished.length ? 'Tap the star next to a player to add them here.'
            : players.length ? 'No players match.' : empty}
        </p>
      )}
      <ul className="pool">
        {list.map((p, i) => {
          const starred = wishlist?.ids.includes(p.id)
          const text = (
            <>
              <strong>{p.name}</strong>
              {p.nickname && <em>“{p.nickname}”</em>}
              <span className="muted">{positionText(p)}{p.skill && `, ${label(p.skill).toLowerCase()}`}</span>
            </>
          )
          return (
            <li key={p.id} className={selected === p.id ? 'selected' : undefined}>
              {onSelect
                ? <button type="button" className="who" aria-pressed={selected === p.id} onClick={() => onSelect(selected === p.id ? null : p.id)}>{text}</button>
                : <div className="who">{text}</div>}
              {showing === 'wishlist' && !needle && (
                <>
                  <button type="button" className="icon" disabled={i === 0} aria-label={`Move ${p.name} up`} onClick={() => wishlist.swap(p.id, list[i - 1].id)}>↑</button>
                  <button type="button" className="icon" disabled={i === list.length - 1} aria-label={`Move ${p.name} down`} onClick={() => wishlist.swap(p.id, list[i + 1].id)}>↓</button>
                </>
              )}
              {wishlist && (
                <button type="button" className="icon star" aria-pressed={starred} aria-label={`${p.name} on my wishlist`} onClick={() => wishlist.toggle(p.id)}>
                  {starred ? '★' : '☆'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
