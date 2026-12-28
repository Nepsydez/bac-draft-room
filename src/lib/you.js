import { useSyncExternalStore } from 'react'

// Which player this phone belongs to, per draft: { "indoor-cup": "player id" }. It's set
// by signing up here or tapping "This is me", stays on this device, and only changes
// what it shows.
const KEY = 'bac-you'
const listeners = new Set()
let all = {}
try { all = JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { /* nobody yet */ }

export function setYou(slug, id) {
  all = { ...all, [slug]: id ?? undefined }
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* lasts until reload */ }
  listeners.forEach((tell) => tell())
}
export const useYou = (slug) => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell) }, () => all[slug] ?? null)
