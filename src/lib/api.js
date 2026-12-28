import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env

// Long enough for a slow connection, short enough to try again before a 15 second pick runs out.
const GIVE_UP_AFTER = 7000

export const supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null

// Calls one of the draft functions in supabase/migrations.
// Errors carry a message fit to show people, and a code such as NAME_TAKEN.
export async function call(name, args) {
  if (!supabase) throw new Error('This site isn’t connected to its database yet. See the README.')
  // Sends missing values as null, so a lost link gets a clear "no longer works" message.
  const sent = Object.fromEntries(Object.entries(args).map(([k, v]) => [k, v ?? null]))
  const { data, error } = await supabase.rpc(name, sent).abortSignal(AbortSignal.timeout(GIVE_UP_AFTER))
  if (!error) return data
  const known = error.code === 'P0001'
  console.error(name, error)
  throw Object.assign(
    new Error(known ? error.message : 'We couldn’t reach the draft. Check your connection and try again.'),
    { code: known ? error.hint : 'UNKNOWN' },
  )
}
