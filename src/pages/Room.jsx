import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminControls from '../components/AdminControls.jsx'
import DraftBar from '../components/DraftBar.jsx'
import Lobby from '../components/Lobby.jsx'
import PickList from '../components/PickList.jsx'
import PlayerPool from '../components/PlayerPool.jsx'
import Stage from '../components/Stage.jsx'
import TeamBoard from '../components/TeamBoard.jsx'
import TeamForm from '../components/TeamForm.jsx'
import { describe, teamsCsv } from '../lib/draft.js'
import { positionText } from '../lib/players.js'
import { getSecrets } from '../lib/secrets.js'
import { setSound, useSound } from '../lib/sound.js'
import { useAutoPick } from '../lib/useCountdown.js'
import { useCrowd } from '../lib/useCrowd.js'
import { useShow, useShowEffects } from '../lib/useShow.js'
import { useWakeLock } from '../lib/useWakeLock.js'
import { useWishlist } from '../lib/useWishlist.js'

// Starts fresh if this device becomes a different captain.
export default function Room({ state, refresh }) {
  return <DraftRoom key={state.me.teamId} state={state} refresh={refresh} />
}

function DraftRoom({ state, refresh }) {
  const { draft, me, teams } = state
  const show = useShow(state)
  // The rest of the page keeps the draft order secret until the reveal is over.
  const secret = show.kind === 'order' && show.shown < teams.length
  const info = useMemo(() => describe(secret
    ? { ...state, draft: { ...draft, currentPick: null }, teams: teams.map((t) => ({ ...t, draftOrder: null })) }
    : state), [state, secret])
  const crowd = useCrowd(draft, me.teamId)
  const sound = useSound()
  const wishlist = useWishlist(state.wishlist, getSecrets(draft.slug).captain)
  const [selected, setSelected] = useState(null)
  const [tab, setTab] = useState(null)
  useAutoPick(state, refresh)

  const setup = draft.status === 'signup', done = draft.status === 'done'
  const captain = me.teamId !== null
  const mine = info.myTurnIn === 0 && draft.status === 'live'
  const choosing = info.available.find((p) => p.id === selected) ?? null
  const picker = !!info.onClock && (captain || me.isAdmin)
  useWakeLock(crowd.ready || draft.status === 'live' || draft.status === 'paused')
  useShowEffects({ show, teams, myPickNo: mine ? info.onClock.pickNo : null })

  useEffect(() => {
    document.title = mine ? 'YOUR PICK! BAC Draft Room' : `${draft.name} | BAC Draft Room`
    return () => { document.title = 'BAC Draft Room' }
  }, [mine, draft.name])

  const tabs = [
    ['players', done ? 'Reserves' : 'Players'],
    ['teams', 'Teams'],
    ...(setup ? [] : [['picks', 'Picks']]),
  ]
  const showing = tab ?? (done ? 'teams' : 'players')

  return (
    <div className={info.onClock ? 'room with-bar' : 'room'}>
      <Stage state={state} info={info} show={show} />
      <div className="row room-links">
        {setup && !captain && <Link className="btn primary" to={`/d/${draft.slug}/join`}>Sign up to play</Link>}
        {me.isAdmin && <Link className="btn" to={`/d/${draft.slug}/admin`}>Admin page</Link>}
        {done && <button type="button" className="btn" onClick={() => download(`${draft.slug}-teams.csv`, teamsCsv(info.rosters, positionText))}>Download spreadsheet</button>}
        {done && <button type="button" className="btn" onClick={() => window.print()}>Print</button>}
        {!done && (!setup || !captain || crowd.ready) && <button type="button" className="btn" onClick={() => setSound(!sound)}>Turn {sound ? 'off' : 'on'} sound</button>}
      </div>
      {me.isAdmin && !setup && <AdminControls state={state} info={info} refresh={refresh} />}
      {setup && <Lobby state={state} crowd={crowd} />}
      {setup && captain && <TeamForm team={info.team[me.teamId]} teams={teams} slug={draft.slug} refresh={refresh} />}

      <nav className="tabs" aria-label="Draft room">
        {tabs.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={showing === id} onClick={() => setTab(id)}>{text}</button>
        ))}
      </nav>
      <div className={`room-grid show-${showing}`}>
        <div className="at-players">
          <PlayerPool players={info.available} title={done ? 'Reserves' : 'Players'} empty={done ? 'Everyone was drafted.' : undefined} wishlist={captain && !done ? wishlist : null}
            selected={choosing?.id} onSelect={picker ? setSelected : null} />
        </div>
        <div className="at-teams"><TeamBoard rosters={info.rosters} onClock={info.onClock} myTeam={me.teamId} /></div>
        {!setup && <div className="at-picks"><PickList {...info} /></div>}
      </div>
      {info.onClock && <DraftBar state={state} info={info} player={picker ? choosing : null} refresh={refresh}
        onDone={() => setSelected(null)} onReactions={crowd.onReactions} />}
    </div>
  )
}

function download(name, text) {
  // The marker at the start makes Excel read accented names correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
