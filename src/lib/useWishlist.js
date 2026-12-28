import { useEffect, useRef, useState } from 'react'
import { call } from './api.js'

// A captain's private list, best first. Changes show at once and save in the
// background, one save at a time so an older list can't replace a newer one.
export function useWishlist(saved, secret) {
  const [ids, setIds] = useState(saved)
  const [error, setError] = useState(null)
  const work = useRef({ wanted: saved, stored: saved, saving: false })

  useEffect(() => {
    const w = work.current
    let retry
    w.wanted = ids
    const save = async () => {
      if (w.saving) return
      w.saving = true
      try {
        while (w.stored !== w.wanted) {
          const next = w.wanted
          await call('save_wishlist', { p_secret: secret, p_player_ids: next })
          w.stored = next
        }
        setError(null)
      } catch (e) {
        setError(`Your wishlist didn’t save. ${e.message}`)
        if (e.code === 'UNKNOWN') retry = setTimeout(save, 3000) // the connection dropped
      } finally {
        w.saving = false
      }
    }
    if (w.stored !== ids) save()
    return () => clearTimeout(retry)
  }, [ids, secret])

  const toggle = (id) => setIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
  // Swaps with the nearest shown neighbour, since drafted players stay in the list unseen.
  const swap = (a, b) => setIds((l) => l.map((x) => (x === a ? b : x === b ? a : x)))
  return { ids, toggle, swap, error }
}
