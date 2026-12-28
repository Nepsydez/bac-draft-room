// Remembers which drafts were opened on this device, newest first, so people can
// find their way back: [{ slug: "indoor-cup", name: "BAC Indoor Cup" }]
// Private links are kept separately, in secrets.js.
const KEY = 'bac-drafts'

export function myDrafts() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? [] } catch { return [] }
}
const save = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10))) } catch { /* not remembered */ } }

export const rememberDraft = (slug, name) => save([{ slug, name }, ...myDrafts().filter((d) => d.slug !== slug)])
export const forgetDraft = (slug) => save(myDrafts().filter((d) => d.slug !== slug))
