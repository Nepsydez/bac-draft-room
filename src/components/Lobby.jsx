import { setSound } from '../lib/sound.js'

const says = { ready: 'Ready', here: 'Here' }

export function CaptainList({ teams, players, captains }) {
  const name = Object.fromEntries(players.map((p) => [p.id, p.name]))
  return (
    <ul className="captains">
      {teams.map((t) => (
        <li key={t.id} className={captains[t.id] ?? 'away'} style={{ '--team': t.colour }}>
          <span><strong>{t.name}</strong> <span className="muted">{name[t.captainId] ?? 'No captain yet'}</span></span>
          {t.captainId && <span className="status">{says[captains[t.id]] ?? 'Not here yet'}</span>}
        </li>
      ))}
    </ul>
  )
}

// Before the draft: who's here, and a button for captains to say they're ready.
export default function Lobby({ state: { teams, players, me }, crowd }) {
  const getReady = () => {
    setSound(true)
    crowd.sayReady()
  }
  return (
    <section className="card lobby">
      <h2>Lobby <span className="count">{crowd.count} here now</span></h2>
      <CaptainList teams={teams} players={players} captains={crowd.captains} />
      {me.teamId && !crowd.ready && (
        <div className="row">
          <button type="button" className="btn primary big" onClick={getReady}>I’m ready</button>
          <p className="muted">Tap this on draft night. It turns on sound and keeps your screen awake.</p>
        </div>
      )}
      {me.teamId && crowd.ready && <p role="status">You’re ready. Keep this page open, and listen for the whistle when it’s your pick.</p>}
    </section>
  )
}
