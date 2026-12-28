import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './api.js'
import { readCrowd } from './draft.js'

const readyIn = new Set() // kept while moving between pages, and forgotten on reload

let device = null
// A random id for this browser, so several tabs count as one person.
export function deviceId() {
  try { device ??= localStorage.getItem('bac-device') } catch { /* make a new one */ }
  if (!device) {
    device = [...crypto.getRandomValues(new Uint8Array(12))].map((n) => n.toString(16).padStart(2, '0')).join('')
    try { localStorage.setItem('bac-device', device) } catch { /* lasts until reload */ }
  }
  return device
}

// Who has the draft open, and which captains are ready. Phones report this about
// themselves, so it's only a guide. No draft rule depends on it.
export function useCrowd({ slug, status }, teamId) {
  const [crowd, setCrowd] = useState({ count: 0, captains: {} })
  const [ready, setReady] = useState(readyIn.has(slug))
  const listeners = useRef(new Set())
  const channel = useRef(null)
  const me = useRef()
  me.current = { teamId, ready }

  useEffect(() => {
    if (!supabase) return
    const room = supabase.channel(`room:${slug}`, { config: { presence: { key: deviceId() } } })
    let timer, before = false
    room
      .on('presence', { event: 'sync' }, () => setCrowd(readCrowd(room.presenceState())))
      .on('broadcast', { event: 'reactions' }, ({ payload }) => listeners.current.forEach((hear) => hear(payload)))
      .subscribe((s) => {
        channel.current = s === 'SUBSCRIBED' ? room : null
        clearTimeout(timer)
        if (!channel.current) return
        // If everyone's connection drops, they all come back together. Waiting a different
        // time on each phone keeps that under Supabase's limit of 20 of these a second.
        timer = setTimeout(() => room.track(me.current), before ? Math.random() * 4000 : 0)
        before = true
      })
    return () => {
      clearTimeout(timer)
      channel.current = null
      supabase.removeChannel(room)
    }
  }, [slug])

  useEffect(() => { channel.current?.track({ teamId, ready }) }, [teamId, ready])

  // Everyone starts fresh if the draft is reset. It isn't cleared when the draft starts,
  // or every captain's phone would report it at once: Supabase allows 20 of these a second.
  const was = useRef(status)
  useEffect(() => {
    if (status === 'signup' && was.current !== 'signup') {
      readyIn.delete(slug)
      setReady(false)
    }
    was.current = status
  }, [slug, status])

  const sayReady = () => { readyIn.add(slug); setReady(true) }
  const onReactions = useCallback((hear) => {
    listeners.current.add(hear)
    return () => listeners.current.delete(hear)
  }, [])
  return { ...crowd, ready, sayReady, onReactions }
}
