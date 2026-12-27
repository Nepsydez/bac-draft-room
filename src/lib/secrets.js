// Remembers the private links opened on this device, per draft:
// { "indoor-cup": { admin: "...", captain: "..." } }
const KEY = 'bac-links'
let memory = null // used only if the browser refuses to store them

const read = () => {
  if (memory) return memory
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { return {} }
}

export const getSecrets = (slug) => read()[slug] ?? {}

export function saveSecret(slug, kind, secret) {
  const all = read()
  const next = { ...all, [slug]: { ...all[slug], [kind]: secret } }
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { memory = next }
}
