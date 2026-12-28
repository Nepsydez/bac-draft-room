import { useCallback, useState } from 'react'

// Runs a button's work once at a time and keeps any error to show beside it.
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const run = async (work) => {
    if (busy) return false
    setBusy(true)
    setError(null)
    try {
      await work()
      return true
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      setBusy(false)
    }
  }
  const clear = useCallback(() => setError(null), [])
  return { run, busy, error, clear }
}
