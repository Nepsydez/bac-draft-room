import { useMemo } from 'react'
import { inkOn, shortName } from '../lib/draft.js'
import { formation, lineUp } from '../lib/pitch.js'
import { positionText, shortPosition } from '../lib/players.js'
import Pitch from './Pitch.jsx'
import Scarf from './Scarf.jsx'
import Shirt, { OpenShirt } from './Shirt.jsx'

// One team's line-up, with its scarf held up behind the far goal. Dashed shirts are
// places still to be filled. "incoming" is a player whose shirt is still in the air.
export default function Court({ team, you, incoming, onPlayer, inert }) {
  const { places, rows, most } = useMemo(() => lineUp(formation(team).line), [team])
  const open = places.filter((p) => !p.who).length
  return (
    <article className="court" inert={inert} style={{ '--team': team.colour, '--ink': inkOn(team.colour) }} aria-label={team.name}>
      <Scarf className="tifo" text={team.name} colour={team.colour} height={48} label={team.name} />
      <Pitch>
        <ul className="line-up" style={{ '--rows': rows, '--most': Math.max(3, most) }}>
          {places.map(({ who, line, key, x, y, near, crowded }) => (
            <li key={key} style={{ left: `${x}%`, top: `${y}%`, '--near': near.toFixed(3) }}
              className={[who && { [incoming]: 'incoming', [you]: 'you' }[who.player.id], crowded && 'crowded'].filter(Boolean).join(' ')}>
              {who ? (
                <button type="button" className="spot" data-player={who.player.id} onClick={() => onPlayer?.(who.player.id)}>
                  <Shirt name={who.player.name} number={who.pickNo ?? 'C'} colour={team.colour} />
                  <b aria-hidden="true">{shortName(who.player.name)}</b>
                  <span className="sr">{who.player.name}, {positionText(who.player)}, {who.captain ? 'captain' : `pick ${who.pickNo}`}</span>
                </button>
              ) : <span className="spot" aria-hidden="true"><OpenShirt /><b>{shortPosition[line]}</b></span>}
            </li>
          ))}
        </ul>
      </Pitch>
      {open > 0 && <p className="sr">{open} place{open > 1 ? 's' : ''} still to fill.</p>}
    </article>
  )
}
