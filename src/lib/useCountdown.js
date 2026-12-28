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

// When time runs out, asks the database to auto-pick. Every open browser does
// this, so it still happens if the captain has dropped off. The database checks
// the time itself and acts only once per pick.
export function useAutoPick({ draft, clockOffset }, refresh) {
  const { slug, status, currentPick, turnEndsAt } = draft
  useEffect(() => {
    if (status !== 'live') return
    let timer
    const ask = async () => {
      await call('resolve_timeout', { p_slug: slug, p_pick_no: currentPick }).catch(() => {})
      await refresh()
      timer = setTimeout(ask, 2000) // cancelled as soon as the draft moves on
    }
    // One second of grace for slow connections, then a small random wait so
    // 40 phones don't all ask at the same instant.
    const wait = turnEndsAt + 1000 - (Date.now() + clockOffset) + Math.random() * 400
    timer = setTimeout(ask, Math.max(0, wait))
    return () => clearTimeout(timer)
  }, [slug, status, currentPick, turnEndsAt, clockOffset, refresh])
}
