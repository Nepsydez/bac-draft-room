import { useEffect, useState } from 'react'
import { call } from './api.js'
import { readClock } from './draft.js'

// The live clock. It follows the database's time, not this device's.
export function useCountdown({ draft, teams, clockOffset }) {
  const [now, setNow] = useState(Date.now)
  const live = draft.status === 'live'
  useEffect(() => {
    setNow(Date.now())
    if (!live) return
    const timer = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(timer)
  }, [live, draft.turnEndsAt])
  return readClock(draft, teams.length, now + clockOffset)
}

// Does some work after a wait, then again and again until it's told to stop. The work takes
// a moment, so stopping has to count while it's still going on.
export function keepDoing(work, wait, pause) {
  let timer, over = false
  const go = async () => {
    await work()
    if (!over) timer = setTimeout(go, pause)
  }
  timer = setTimeout(go, Math.max(0, wait))
  return () => { over = true; clearTimeout(timer) }
}

// When time runs out, asks the database to auto-pick. Every open browser does
// this, so it still happens if the captain has dropped off. The database checks
// the time itself and acts only once per pick.
export function useAutoPick({ draft, picks, me, clockOffset }, refresh) {
  const { slug, status, currentPick, turnEndsAt } = draft
  const mine = picks.find((p) => p.pickNo === currentPick)?.teamId === me.teamId
  useEffect(() => {
    if (status !== 'live') return
    const ask = async () => {
      await call('resolve_timeout', { p_slug: slug, p_pick_no: currentPick }).catch(() => {})
      await refresh()
    }
    // One second of grace for slow connections. Then the captain's own phone asks first.
    // The others wait a bit longer, each a different time, so 40 of them don't ask at once.
    const wait = turnEndsAt + 1000 - (Date.now() + clockOffset) + (mine ? 0 : 300 + Math.random() * 1500)
    return keepDoing(ask, wait, 2000)
  }, [slug, status, currentPick, turnEndsAt, clockOffset, mine, refresh])
}
