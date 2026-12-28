import { useCallback, useEffect, useRef, useState } from 'react'
import { call, supabase } from './api.js'
import { getSecrets } from './secrets.js'

const CHECK_EVERY = 10_000 // a backup in case a live update is missed
const RETRY_EVERY = 2000 // while the connection is lost

// The draft as this device is allowed to see it, kept up to date.
export function useDraft(slug) {
  const [state, setState] = useState(null)
  const [error, setError] = useState(null)
  const version = useRef(null)

  const refresh = useCallback(async () => {
    try {
      const next = await call('get_draft_state', {
        p_slug: slug,
        p_secrets: Object.values(getSecrets(slug)),
        p_known_version: version.current,
      })
      setError(null)
      // Replies can arrive out of order, so never go back to an older one.
      if (next.unchanged || next.version < version.current) return
      version.current = next.version
      setState({ ...next, clockOffset: next.serverNow - Date.now() })
    } catch (e) {
      setError(e)
    }
  }, [slug])

  useEffect(() => {
    version.current = null
    setState(null)
    refresh()
    const timer = setInterval(refresh, CHECK_EVERY)
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    const channel = supabase
      ?.channel(`draft:${slug}`)
      .on('broadcast', { event: 'changed' }, refresh)
      .subscribe((status) => status === 'SUBSCRIBED' && refresh())
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
      if (channel) supabase.removeChannel(channel)
    }
  }, [slug, refresh])

  const lost = error?.code === 'UNKNOWN'
  useEffect(() => {
    if (!lost) return
    const timer = setInterval(refresh, RETRY_EVERY)
    return () => clearInterval(timer)
  }, [lost, refresh])

  return { state, error, refresh }
}
