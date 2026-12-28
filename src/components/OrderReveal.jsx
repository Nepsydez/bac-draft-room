// Shows who picks when, one team at a time, with first pick last.
export default function OrderReveal({ teams, players, shown }) {
  const order = [...teams].sort((a, b) => a.draftOrder - b.draftOrder)
  const hidden = order.length - shown
  return (
    <div className="order">
      <h1>{hidden ? 'Who picks first?' : `First pick: ${order[0].name}`}</h1>
      <ol className={order.length > 5 ? 'two' : ''}>
        {order.map((t, i) => (
          <li key={t.id} className={i >= hidden ? 'open' : ''} style={{ '--team': t.colour }}>
            <b>{i + 1}</b>
            {i >= hidden && <span><strong>{t.name}</strong> {players.find((p) => p.id === t.captainId)?.name}</span>}
          </li>
        ))}
      </ol>
    </div>
  )
}
