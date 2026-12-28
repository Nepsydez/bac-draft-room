import { useCallback, useEffect, useRef, useState } from 'react'
import { call } from '../lib/api.js'
import { deviceId } from '../lib/useCrowd.js'

// The database accepts only these. See supabase/migrations/0003_reactions.sql.
const EMOJI = [['🔥', 'Fire'], ['👏', 'Applause'], ['😂', 'Laughing'], ['😱', 'Shocked'], ['🐐', 'Greatest of all time']]
const MOST_AT_ONCE = 18

const sum = (totals) => EMOJI.reduce((n, [e]) => n + (Number(totals?.[e]) || 0), 0)

// One emoji each for the newest pick. The page gives this a new key for every
// pick, so it always starts from zero.
export default function Reactions({ slug, pick, player, onReactions }) {
  const [totals, setTotals] = useState({})
  const [mine, setMine] = useState(null)
  const [floating, setFloating] = useState([])
  const known = useRef({})
  const waiting = useRef(null)

  // Takes new totals and floats an emoji up the screen for each one added.
  const take = useCallback((next) => {
    const fresh = [], merged = {}
    for (const [emoji] of EMOJI) {
      const had = known.current[emoji] ?? 0
      merged[emoji] = Math.max(had, Number(next?.[emoji]) || 0)
      for (let i = had; i < merged[emoji] && fresh.length < MOST_AT_ONCE; i++) {
        fresh.push({ id: `${emoji}${i}`, emoji, style: { left: `${4 + Math.random() * 88}%`, animationDelay: `${Math.random() * 0.8}s` } })
      }
    }
    known.current = merged
    setTotals(merged)
    if (fresh.length) setFloating((now) => [...now, ...fresh].slice(-MOST_AT_ONCE))
  }, [])

  useEffect(() => {
    const stop = onReactions(({ pickNo, totals: next }) => {
      if (pickNo !== pick.pickNo) return
      take(next)
      if (waiting.current && sum(next) >= waiting.current.sum) {
        clearTimeout(waiting.current.timer)
        waiting.current = null
      }
    })
    return () => { stop(); clearTimeout(waiting.current?.timer) }
  }, [onReactions, pick.pickNo, take])

  const send = async (emoji, tries = 4) => {
    const reply = await call('react', { p_slug: slug, p_pick_no: pick.pickNo, p_emoji: emoji, p_person: deviceId() }).catch(() => null)
    if (!reply) return
    take(reply.totals)
    // Totals go out once a second. If ours missed the last one, ask again soon,
    // unless a message arrives first that already includes it.
    if (!reply.shared && tries) {
      waiting.current = { sum: sum(reply.totals), timer: setTimeout(() => send(emoji, tries - 1), 1000 + Math.random() * 500) }
    }
  }
  const react = (emoji) => {
    setMine(emoji)
    take({ ...known.current, [emoji]: (known.current[emoji] ?? 0) + 1 })
    send(emoji)
  }

  return (
    <div className="reactions" role="group" aria-label={`React to ${player?.name}`}>
      {EMOJI.map(([emoji, name]) => (
        <button key={emoji} type="button" aria-label={name} aria-pressed={mine === emoji} disabled={mine !== null} onClick={() => react(emoji)}>
          {emoji}{totals[emoji] > 0 && <span>{totals[emoji]}</span>}
        </button>
      ))}
      <div className="floating" aria-hidden="true">
        {floating.map((f) => (
          <span key={f.id} style={f.style} onAnimationEnd={() => setFloating((now) => now.filter((x) => x.id !== f.id))}>{f.emoji}</span>
        ))}
      </div>
    </div>
  )
}
