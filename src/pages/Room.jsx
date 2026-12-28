import { useCallback, useEffect, useInsertionEffect, useMemo, useState } from 'react'
import AdminControls from '../components/AdminControls.jsx'
import DraftBar from '../components/DraftBar.jsx'
import DressingRoom from '../components/DressingRoom.jsx'
import FullTime from '../components/FullTime.jsx'
import Lobby from '../components/Lobby.jsx'
import PickList from '../components/PickList.jsx'
import PlayerPool from '../components/PlayerPool.jsx'
import Squads from '../components/Squads.jsx'
import Stage from '../components/Stage.jsx'
import Walkout from '../components/Walkout.jsx'
import { describe, openTab, teamsCsv } from '../lib/draft.js'
import { FLIGHT_MS, useLinger } from '../lib/motion.js'
import { formation } from '../lib/pitch.js'
import { positionText } from '../lib/players.js'
import { getSecrets } from '../lib/secrets.js'
import { useAutoPick } from '../lib/useCountdown.js'
import { useCrowd } from '../lib/useCrowd.js'
import { useShow, useShowEffects } from '../lib/useShow.js'
import { useWakeLock } from '../lib/useWakeLock.js'
import { useWishlist } from '../lib/useWishlist.js'
import { setYou, useYou } from '../lib/you.js'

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
  const wishlist = useWishlist(state.wishlist, getSecrets(draft.slug).captain)
  const youAre = useYou(draft.slug)
  const [chosen, setChosen] = useState(null)
  const [tab, setTab] = useState(null) // the one you tapped, and whether that was at full time
  const [pinned, setPinned] = useState(null)
  useAutoPick(state, refresh)

  // Full time waits until the last player has had their walkout.
  const status = draft.status === 'done' && show.kind === 'pick' ? 'live' : draft.status
  const setup = status === 'signup', done = status === 'done', live = !setup && !done
  const captain = me.teamId !== null
  const mine = info.myTurnIn === 0 && draft.status === 'live'
  const you = captain ? info.team[me.teamId].captainId : youAre
  const signing = show.kind === 'pick' && info.player[info.last.playerId] ? info.last : null
  const walkout = useLinger(signing, FLIGHT_MS), recent = useLinger(signing, 2400)
  useWakeLock(live || (setup && crowd.ready))
  useShowEffects({ show, teams, myPickNo: mine ? info.onClock.pickNo : null, yourTeam: signing?.playerId === you ? info.team[signing.teamId] : null })

  useEffect(() => {
    document.title = mine ? 'YOUR PICK! BAC Draft Room' : `${draft.name} | BAC Draft Room`
    return () => { document.title = 'BAC Draft Room' }
  }, [mine, draft.name])
  // The house lights go down for the draft. The header changes size with them, so this
  // comes before anything on the page is measured.
  useInsertionEffect(() => {
    const lights = (down) => {
      document.body.classList.toggle('lights-down', down)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', down ? '#2b0610' : '#7a1029')
    }
    lights(live)
    return () => lights(false)
  }, [live])

  // The next draft follows the live pick again, whichever team you were looking at.
  useEffect(() => { if (!live) setPinned(null) }, [live])

  const choose = useCallback((id, byKeyboard) => setChosen(id ? { id, byKeyboard } : null), [])
  const close = useCallback(() => setChosen(null), [])
  const looking = chosen && info.player[chosen.id] ? chosen : null
  // Someone you chose before your turn is gone once another team picks them.
  const stale = looking && captain && live && info.last?.playerId === looking.id
  useEffect(() => { if (stale) setChosen(null) }, [stale])

  const roster = info.rosters.find((t) => t.captainId === you || t.picks.some((p) => p.playerId === you && p.pickNo !== signing?.pickNo)) // your team, once you have one
  // The pitch lingers on a new signing, then moves on to the team on the clock.
  const focus = pinned ?? (signing || !mine ? recent.item?.teamId : null) ?? info.onClock?.teamId ?? me.teamId ?? info.rosters[0].id
  const tabs = [
    ...(done && !info.available.length ? [] : [['players', done ? 'Reserves' : 'Players', info.available.length]]),
    ['teams', 'Squads', teams.length],
    ['picks', 'Picks', info.made.length],
  ]
  const showing = openTab(tabs.map(([id]) => id), tab, { done, captain })
  const nobody = live ? 'Everyone has been picked.' : 'Nobody has been approved yet. Players show up here as they join.'
  const people = captain || (me.isAdmin && live)
    ? <PlayerPool players={info.available} title={done ? 'Reserves' : 'Players'} empty={nobody} wishlist={captain && !done ? wishlist : null} needs={live && captain ? formation(roster).needs : []} selected={looking?.id} onSelect={choose} />
    : <DressingRoom players={info.available} title={done ? 'Reserves' : 'Players'} empty={nobody} you={you} selected={looking?.id} onSelect={choose} />

  return (
    <div className={`room ${status}${show.kind === 'order' ? ' drawing' : ''}`}>
      <div className="top">
        <Stage state={state} info={info} show={show} />
        {!setup && (
          <nav className="tabs" aria-label="Draft room" style={{ '--tabs': tabs.length, '--at': tabs.findIndex(([id]) => id === showing) }}>
            {tabs.map(([id, text, count]) => (
              <button key={id} type="button" data-tab={id} aria-pressed={showing === id} onClick={() => { setTab({ id, done }); close() }}>{text} <span>{count}</span></button>
            ))}
          </nav>
        )}
      </div>
      {(done || (live && me.isAdmin)) && (
        <div className="tools">
          {done && (
            <div className="row">
              <button type="button" className="btn" onClick={() => download(`${draft.slug}-teams.csv`, teamsCsv(info.rosters, positionText))}>Download spreadsheet</button>
              <button type="button" className="btn" onClick={() => window.print()}>Print</button>
            </div>
          )}
          {me.isAdmin && <AdminControls state={state} info={info} refresh={refresh} />}
        </div>
      )}
      {setup ? (
        <div className="lobby-grid">
          <Lobby state={state} info={info} crowd={crowd} you={you} refresh={refresh} />
          {people}
        </div>
      ) : (
        <div className={`room-grid show-${showing}${done ? ' final' : ''}`}>
          {(live || info.available.length > 0) && <div className="at-players">{people}</div>}
          <div className="at-teams">
            {done ? <FullTime rosters={info.rosters} mine={roster?.id} you={you} incoming={walkout.item?.playerId} onPlayer={choose} />
              : <Squads rosters={info.rosters} focus={focus} pinned={pinned} onPin={setPinned} onClock={info.onClock} mine={roster?.id} you={you}
                  incoming={walkout.item?.playerId} onPlayer={choose} />}
          </div>
          <div className="at-picks"><PickList {...info} onPlayer={choose} done={done} /></div>
          {/* A captain who still has players to choose keeps the list in view while others are shown off. */}
          {walkout.item && <Walkout key={walkout.item.pickNo} pick={walkout.item} player={info.player[walkout.item.playerId]} team={info.team[walkout.item.teamId]}
            leaving={walkout.leaving} isYou={walkout.item.playerId === you}
            compact={captain && showing === 'players' && info.myTurnIn !== null && walkout.item.teamId !== me.teamId} />}
        </div>
      )}
      {/* For captains who can't see the screen. It speaks up as their clock starts. */}
      {captain && <p className="sr" role="alert">{mine && !show.kind && 'It’s your pick.'}</p>}
      <DraftBar state={state} info={info} chosen={looking} wishlist={captain && !done ? wishlist : null} you={captain ? null : you} onYou={(id) => setYou(draft.slug, id)}
        incoming={walkout.item?.playerId} refresh={refresh} onClose={close} onReactions={crowd.onReactions} />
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
