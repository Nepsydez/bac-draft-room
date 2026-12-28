import { call } from '../lib/api.js'
import { getSecrets } from '../lib/secrets.js'
import { useAction } from '../lib/useAction.js'
import { useCountdown } from '../lib/useCountdown.js'
import Reactions from './Reactions.jsx'
import { ConfirmButton, ErrorText } from './ui.jsx'

// Stays at the bottom of the screen: drafting on your turn, reacting on everyone else's.
export default function DraftBar({ state, info, player, refresh, onDone, onReactions }) {
  const { draft, me } = state
  const { onClock, team, myTurnIn, last } = info
  const { phase } = useCountdown(state)
  const { run, busy, error } = useAction()
  const secrets = getSecrets(draft.slug)
  const mine = myTurnIn === 0

  const pick = (name, secret) => run(async () => {
    try {
      await call(name, { p_secret: secret, p_pick_no: onClock.pickNo, p_player_id: player.id })
      onDone()
    } finally {
      await refresh() // on an error too, since the board has probably moved on
    }
  })

  const prompt = mine
    ? { reveal: 'You’re up next. Get ready.', running: 'It’s your pick. Tap a player.', paused: 'It’s your pick once the draft resumes.', over: 'Time’s up.' }[phase]
    : me.teamId && (myTurnIn === null ? 'Your squad is full.' : myTurnIn === 1 ? 'You pick next.' : `You pick in ${myTurnIn} turns.`)
  const canDraft = mine && phase === 'running'

  const reactions = draft.reactionsOn && last && !mine
  if (!player && !prompt && !error && !reactions) return null
  return (
    <div className={`draft-bar${mine ? ' mine' : ''}`}>
      <ErrorText>{error}</ErrorText>
      {(player || prompt) && <div className="row">
        <p>{player && <strong>{player.name}</strong>}{(!player || !canDraft) && prompt && <span>{prompt}</span>}</p>
        {player && mine && (
          <button type="button" className="btn primary big" disabled={!canDraft || busy} onClick={() => pick('make_pick', secrets.captain)}>
            {busy ? 'Drafting…' : `Draft ${player.name.split(' ')[0]}`}
          </button>
        )}
        {player && me.isAdmin && !mine && (
          <ConfirmButton key={`${onClock.pickNo}-${player.id}`} disabled={busy} confirm={`Yes, pick for ${team[onClock.teamId].name}`}
            onConfirm={() => pick('admin_pick', secrets.admin)}>Pick for {team[onClock.teamId].name}</ConfirmButton>
        )}
      </div>}
      {reactions && <Reactions key={`${last.pickNo}-${last.playerId}`} slug={draft.slug} pick={last} player={info.player[last.playerId]} onReactions={onReactions} />}
    </div>
  )
}
