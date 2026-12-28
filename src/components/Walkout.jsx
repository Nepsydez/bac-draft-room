import { useLayoutEffect, useRef } from 'react'
import { inkOn } from '../lib/draft.js'
import { fly } from '../lib/motion.js'
import { positionText } from '../lib/players.js'
import Pitch from './Pitch.jsx'
import Scarf from './Scarf.jsx'
import Shirt from './Shirt.jsx'

// Where the shirt lands: its place on the pitch, or the nearest thing to it on the screen.
const landing = (player, team) => [
  `.court:not([inert]) [data-player="${player}"] .shirt`,
  `.bench [data-player="${player}"] .shirt`, // your own squad, in the bar at the bottom
  `[data-team="${team}"] .shirt`, // the team's name in the list of squads
  '[data-tab="teams"]',
].map((place) => document.querySelector(place)).find((el) => {
  const { left, right, top, bottom, width } = el?.getBoundingClientRect() ?? {}
  return width && left >= 0 && right <= innerWidth && bottom > 0 && top < innerHeight
})

// Long names get smaller, narrower letters, so they never push the rest off the screen.
const fit = (name) => {
  const longest = Math.max(...name.split(/[\s-]+/).map((word) => word.length))
  return { '--fit': Math.min(1, 15 / longest, Math.sqrt(30 / name.length)).toFixed(2), fontStretch: name.length > 16 || longest > 11 ? '92%' : '118%' }
}

// Three seconds of fame for each player picked: under the lights, their club shirt spins
// into the team's kit, then flies to its place in the squad. The same news is in the
// text underneath, so screen readers skip this.
export default function Walkout({ pick, player, team, leaving, compact, isYou }) {
  const kit = useRef(null)
  useLayoutEffect(() => {
    if (leaving) fly(kit.current, landing(player.id, team.id))
  }, [leaving, player.id, team.id])
  return (
    <div className={['walkout', compact && 'compact', leaving && 'leaving'].filter(Boolean).join(' ')}
      style={{ '--team': team.colour, '--ink': inkOn(team.colour) }} aria-hidden="true">
      <Pitch />
      <div className="lights" />
      <Scarf text={team.name} colour={team.colour} height={compact ? 42 : 60} />
      <div className="kit">
        <div className="spin">
          <Shirt name={player.name} number="?" />
          <div ref={kit}><Shirt name={player.name} number={pick.pickNo} colour={team.colour} /></div>
        </div>
      </div>
      <div className="walkout-text">
        <p className="signed-as">{isYou ? 'That’s you! ' : ''}Pick {pick.pickNo}, {positionText(player).toLowerCase()}</p>
        <strong style={fit(player.name)}>{player.name}</strong>
        {player.nickname && <em>“{player.nickname}”</em>}
        {player.funFact && <p>{player.funFact}</p>}
        {pick.by === 'auto' && <p>Auto-picked when time ran out.</p>}
      </div>
    </div>
  )
}
