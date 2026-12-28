import { useCallback, useEffect, useState } from 'react'
import { call } from '../lib/api.js'
import { inkOn } from '../lib/draft.js'
import { buzz } from '../lib/motion.js'
import { formation, lines } from '../lib/pitch.js'
import { shortPosition } from '../lib/players.js'
import { getSecrets } from '../lib/secrets.js'
import { play } from '../lib/sound.js'
import { useAction } from '../lib/useAction.js'
import { useCountdown } from '../lib/useCountdown.js'
import Icon from './Icon.jsx'
import PlayerCard from './PlayerCard.jsx'
import Reactions from './Reactions.jsx'
import Shirt, { OpenShirt } from './Shirt.jsx'
import { ConfirmButton, ErrorText } from './ui.jsx'

// Tells the styles how tall the bar is, for things that sit just above it.
const measure = (bar) => {
  const watch = new ResizeObserver(() => document.body.style.setProperty('--bar', `${bar.offsetHeight}px`))
  watch.observe(bar)
  return () => watch.disconnect()
}

// Stays at the bottom of the screen, within reach of your thumb: drafting on your turn,
// reacting on everyone else's, and a closer look at any player you tap.
export default function DraftBar({ state, info, chosen, wishlist, you, onYou, incoming, refresh, onClose, onReactions }) {
  const { draft, me } = state
  const { onClock, team, player: everyone, myTurnIn, myNext, last, available, rosters } = info
  const { phase, part } = useCountdown(state)
  const { run, busy, error, clear } = useAction()
  const [skipped, setSkipped] = useState(null) // the pick for which you closed the suggestion
  const secrets = getSecrets(draft.slug)
  const mine = myTurnIn === 0
  const canDraft = mine && phase === 'running'
  const free = (id) => available.some((p) => p.id === id)

  // On your turn, the top of your wishlist is one tap away.
  const wish = canDraft && !chosen && skipped !== onClock.pickNo && wishlist?.ids.find(free)
  const player = chosen ? everyone[chosen.id] : wish ? everyone[wish] : null
  // An error stays long enough to read, or until you choose someone else.
  useEffect(() => { if (chosen) clear() }, [chosen?.id, clear])
  useEffect(() => {
    if (!error) return
    const timer = setTimeout(clear, 8000)
    return () => clearTimeout(timer)
  }, [error, clear])

  const pick = (name, secret) => run(async () => {
    play('drum')
    buzz(40)
    try {
      await call(name, { p_secret: secret, p_pick_no: onClock.pickNo, p_player_id: player.id })
      onClose()
      await refresh()
    } catch (e) {
      refresh() // the board has probably moved on
      throw e
    }
  })
  const close = useCallback(() => { onClose(); setSkipped(onClock?.pickNo) }, [onClose, onClock?.pickNo])

  const prompt = !onClock ? null : mine
    ? { reveal: 'You’re up next.', running: 'It’s your pick. Tap a player.', paused: 'Paused on your pick.', over: 'Time’s up.' }[phase]
    : me.teamId && (myTurnIn === null ? 'Your squad is full.' : myTurnIn === 1 ? 'You pick next.' : `You pick in ${myTurnIn} turns.`)
  const reactions = (onClock || incoming) && draft.reactionsOn && last && !mine // the last pick gets some too
  const myTeam = rosters.find((t) => t.id === me.teamId)
  if (!player && !prompt && !error && !reactions) return null

  // The team a player belongs to, or would join.
  const home = player && (rosters.find((t) => t.captainId === player.id || t.picks.some((p) => p.playerId === player.id)))
  const kit = home ?? (player && free(player.id) ? myTeam : null)
  const number = home ? (home.captainId === player.id ? 'C' : home.picks.find((p) => p.playerId === player.id).pickNo) : (kit && myNext?.pickNo) ?? '?'
  const starred = wishlist?.ids.includes(player?.id)
  const wishRank = wishlist?.ids.filter(free).indexOf(player?.id) + 1

  return (
    <div ref={measure} className={`draft-bar${mine ? ' mine' : ''}`} style={myTeam && { '--team': myTeam.colour, '--ink': inkOn(myTeam.colour) }}>
      <ErrorText>{error}</ErrorText>
      {player ? (
        <PlayerCard player={player} colour={kit?.colour} number={number} focus={chosen?.byKeyboard} onClose={close}
          note={wish ? 'Top of your wishlist' : home && (home.captainId === player.id ? `Captain of ${home.name}` : `Plays for ${home.name}`)}>
          {mine && free(player.id) && (
            <button type="button" className="btn primary big" disabled={!canDraft || busy} onClick={() => pick('make_pick', secrets.captain)}>
              <span className="fuse" style={{ scale: `${canDraft ? part : 0} 1` }} />
              <span>{busy ? 'Drafting…' : canDraft ? `Draft ${player.name.split(' ')[0]}` : prompt}</span>
            </button>
          )}
          {onClock && me.isAdmin && !mine && free(player.id) && (
            <ConfirmButton key={`${onClock.pickNo}-${player.id}`} disabled={busy} confirm={`Yes, pick for ${team[onClock.teamId].name}`}
              onConfirm={() => pick('admin_pick', secrets.admin)}>Pick for {team[onClock.teamId].name}</ConfirmButton>
          )}
          {wishlist && !mine && free(player.id) && (
            <button type="button" className="btn" aria-pressed={starred} onClick={() => wishlist.toggle(player.id)}>
              <Icon name="star" filled={starred} />{starred ? `Number ${wishRank} on your wishlist` : 'Add to wishlist'}
            </button>
          )}
          {!me.teamId && (you === player.id
            ? <button type="button" className="btn" onClick={() => onYou(null)}>This isn’t me</button>
            : !you && <button type="button" className="btn" onClick={() => { onYou(player.id); onClose() }}>This is me</button>)}
        </PlayerCard>
      ) : prompt && (
        <div className="bar-row">
          <p>{prompt}</p>
          <Bench team={myTeam} incoming={incoming} />
        </div>
      )}
      {reactions && <Reactions key={`${last.pickNo}-${last.playerId}`} slug={draft.slug} pick={last} player={everyone[last.playerId]} onReactions={onReactions} />}
    </div>
  )
}

// Your squad at a glance, from the back: who you have, and what's still open.
function Bench({ team, incoming }) {
  if (!team) return null
  const { line } = formation(team)
  return (
    <ul className="bench" aria-label={`Your squad: ${team.picks.length + 1} of ${team.size}`}>
      {[...lines].reverse().flatMap((l) => line[l].map((who, i) => (
        <li key={who?.player.id ?? `${l}${i}`} data-player={who?.player.id} className={who && who.player.id === incoming ? 'incoming' : undefined}>
          {who ? <Shirt number={who.pickNo ?? 'C'} colour={team.colour} /> : <OpenShirt />}
          <span>{shortPosition[l]}</span>
        </li>
      )))}
    </ul>
  )
}
