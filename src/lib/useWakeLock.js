import { useEffect } from 'react'

// Stops the phone's screen from going dark, on browsers that allow it.
export function useWakeLock(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return
    let lock = null, over = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      const next = await navigator.wakeLock.request('screen').catch(() => null)
      if (over) next?.release()
      else lock = next
    }
    ask()
    // Phones drop it whenever you switch apps, so ask again on the way back.
    document.addEventListener('visibilitychange', ask)
    return () => {
      over = true
      document.removeEventListener('visibilitychange', ask)
      lock?.release().catch(() => {})
    }
  }, [on])
}
