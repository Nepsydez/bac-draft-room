import { inkOn, shirtName } from '../lib/draft.js'

// Signing day: the player's new shirt, held up over the top of the room.
// The same news is in the text underneath, so screen readers skip this.
export default function PickReveal({ pick, player, team }) {
  return (
    <div className="reveal" style={{ '--team': team.colour }} aria-hidden="true">
      <Shirt name={shirtName(player.name)} number={pick.pickNo} colour={team.colour} />
      <div className="reveal-text">
        <p>{pick.by === 'auto' ? 'Auto-picked for' : 'Signed by'} {team.name}</p>
        <strong>{player.name}</strong>
        {player.nickname && <em>“{player.nickname}”</em>}
        {player.funFact && <p>{player.funFact}</p>}
      </div>
    </div>
  )
}

function Shirt({ name, number, colour }) {
  const ink = inkOn(colour)
  return (
    <svg className="shirt" viewBox="0 0 120 116">
      <path fill={colour} stroke={ink} strokeWidth="2" strokeLinejoin="round"
        d="M41 7 Q60 17 79 7 L98 14 L117 42 L100 54 L93 45 V110 H27 V45 L20 54 L3 42 L22 14 Z" />
      <path fill="none" stroke={ink} strokeWidth="3.5" d="M41 7 Q60 17 79 7 M8 36 L25 48 M112 36 L95 48" />
      <g fill={ink} textAnchor="middle">
        <text x="60" y="38" fontSize={Math.min(13, 100 / name.length)}>{name.toUpperCase()}</text>
        <text x="60" y="92" fontSize="54">{number}</text>
      </g>
    </svg>
  )
}
