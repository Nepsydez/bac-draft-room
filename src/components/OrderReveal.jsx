import Scarf from './Scarf.jsx'

// The draw: who picks when, one team at a time, with first pick last.
export default function OrderReveal({ teams, players, shown }) {
  const order = [...teams].sort((a, b) => a.draftOrder - b.draftOrder)
  const hidden = order.length - shown
  const many = order.length > 5
  const height = many ? 28 : innerWidth >= 900 && innerHeight >= 640 ? 74 : 44
  return (
    <div className="order">
      <h1 key={hidden ? 'draw' : 'first'}>{hidden ? 'Who picks first?' : `First pick: ${order[0].name}`}</h1>
      <ol className={many ? 'many' : undefined}>
        {order.map((t, i) => (
          <li key={t.id} className={i >= hidden ? 'open' : undefined}>
            <b className="ball">{i + 1}</b>
            {i >= hidden && (
              <div>
                <Scarf text={t.name} colour={t.colour} height={height} label={t.name} />
                <span>{players.find((p) => p.id === t.captainId)?.name}</span>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
