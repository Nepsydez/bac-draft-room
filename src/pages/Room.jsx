import { Link } from 'react-router-dom'
import { positionText } from '../lib/players.js'

export default function Room({ state: { draft, teams, players, me } }) {
  const byId = Object.fromEntries(players.map((p) => [p.id, p]))
  const captains = new Set(teams.map((t) => t.captainId))
  const pool = players.filter((p) => !captains.has(p.id) && (p.status ?? 'approved') === 'approved')
  const mine = teams.find((t) => t.id === me.teamId)

  return (
    <>
      <div className="page-head">
        <h1>{draft.name}</h1>
        <div className="row">
          {draft.status === 'signup' && <Link className="btn primary" to={`/d/${draft.slug}/join`}>Sign up</Link>}
          {me.isAdmin && <Link className="btn" to={`/d/${draft.slug}/admin`}>Admin</Link>}
        </div>
      </div>
      {mine && <p className="notice">You’re the captain of <strong>{mine.name}</strong>. Come back to this page on draft night.</p>}

      <h2>Captains</h2>
      <ul className="grid">
        {teams.map((t) => (
          <li className="card team" key={t.id} style={{ '--team': t.colour }}>
            <strong>{t.name}</strong>
            <span>{byId[t.captainId]?.name ?? 'Captain to be chosen'}</span>
          </li>
        ))}
      </ul>

      <h2>Players <span className="count">{pool.length}</span></h2>
      {pool.length ? (
        <ul className="grid">
          {pool.map((p) => (
            <li className="card player" key={p.id}>
              <strong>{p.name}</strong>
              {p.nickname && <em>“{p.nickname}”</em>}
              <span>{positionText(p)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No approved players yet.</p>}
    </>
  )
}
