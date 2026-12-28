export default function PickList({ made, player, team }) {
  return (
    <section className="panel" aria-label="Picks so far">
      <h2>Picks <span className="count">{made.length}</span></h2>
      {made.length === 0 && <p className="muted empty">Picks show up here, newest first.</p>}
      <ol className="picks">
        {[...made].reverse().map((p) => (
          <li key={p.pickNo} style={{ '--team': team[p.teamId].colour }}>
            <span className="count">{p.pickNo}</span>
            <span><strong>{player[p.playerId]?.name}</strong> <span className="muted">to {team[p.teamId].name}{p.by === 'auto' && ', auto-pick'}{p.by === 'admin' && ', by the admin'}</span></span>
          </li>
        ))}
      </ol>
    </section>
  )
}
