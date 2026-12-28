import { useState } from 'react'
import { inkOn } from '../lib/draft.js'
import { buzz } from '../lib/motion.js'
import { setSound } from '../lib/sound.js'
import Go from './Go.jsx'
import Icon from './Icon.jsx'
import Scarf from './Scarf.jsx'
import Shirt from './Shirt.jsx'
import TeamForm from './TeamForm.jsx'

export const CaptainStatus = ({ is }) => (
  <span className="status">{is === 'ready' && <Icon name="check" />}{{ ready: 'Ready', here: 'Here' }[is] ?? 'Not here yet'}</span>
)

function CaptainList({ teams, players, captains }) {
  const name = Object.fromEntries(players.map((p) => [p.id, p.name]))
  return (
    <ul className="captains">
      {teams.map((t) => (
        <li key={t.id} className={captains[t.id] ?? 'away'}>
          <Scarf text={t.name} colour={t.colour} height={46} label={t.name} />
          <span>{name[t.captainId] ?? <span className="muted">No captain yet</span>}</span>
          {t.captainId && <CaptainStatus is={captains[t.id]} />}
        </li>
      ))}
    </ul>
  )
}

// Before the draft: what you should do now, and who's here.
export default function Lobby({ state, info, crowd, you, refresh }) {
  const { draft, teams, players, me } = state
  return (
    <section className="lobby">
      {me.teamId ? <CaptainDesk team={info.team[me.teamId]} captain={info.player[info.team[me.teamId].captainId]} teams={teams} slug={draft.slug} crowd={crowd} refresh={refresh} />
        : <PlayerDesk draft={draft} player={info.player[you]} signedUp={!!you} />}
      <div className="panel">
        <div className="panel-head">
          <h2>Captains</h2>
          <p className="here"><i />{crowd.count} here now</p>
        </div>
        <CaptainList teams={teams} players={players} captains={crowd.captains} />
      </div>
    </section>
  )
}

function CaptainDesk({ team, captain, teams, slug, crowd, refresh }) {
  const [editing, setEditing] = useState(/^Team [A-J]$/.test(team.name)) // open until they've named it
  const getReady = () => {
    setSound(true)
    buzz(40)
    crowd.sayReady()
  }
  return (
    <div className="desk" style={{ '--team': team.colour, '--ink': inkOn(team.colour) }}>
      <Shirt name={captain?.name} number="C" colour={team.colour} />
      <div className="desk-text">
        <h2>You’re captain of {team.name}</h2>
        {crowd.ready ? <p role="status">You’re ready. Keep this page open, and listen for the whistle when it’s your pick.</p>
          : <p>Tap “I’m ready” on draft night. It turns on sound and keeps your screen awake.</p>}
        <div className="row">
          {!crowd.ready && <button type="button" className="btn primary big" onClick={getReady}>I’m ready</button>}
          <button type="button" className="btn" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? 'Close' : 'Change name or kit'}</button>
        </div>
      </div>
      {editing && <TeamForm key={team.name + team.colour} team={team} teams={teams} slug={slug} refresh={refresh} onSaved={() => setEditing(false)} />}
    </div>
  )
}

function PlayerDesk({ draft, player, signedUp }) {
  if (player) {
    return (
      <div className="desk">
        <Shirt name={player.name} number="?" />
        <div className="desk-text">
          <h2>You’re in, {player.name.split(' ')[0]}.</h2>
          <p>Come back on draft night to see who picks you. The pick you go at becomes your shirt number.</p>
        </div>
      </div>
    )
  }
  return (
    <div className="desk">
      <Shirt name={signedUp ? '' : 'You'} number="?" />
      <div className="desk-text">
        <h2>{signedUp ? 'You’re signed up.' : 'Want to play?'}</h2>
        <p>{signedUp ? 'You’ll appear below once the admin approves you.' : 'Sign up in under a minute. Already signed up? Tap your shirt below so we know it’s you.'}</p>
        {!signedUp && <Go className="btn primary" to={`/d/${draft.slug}/join`}>Sign up to play</Go>}
      </div>
    </div>
  )
}
