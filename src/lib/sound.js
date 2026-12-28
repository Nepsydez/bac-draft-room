import { useSyncExternalStore } from 'react'

// Short sounds made by the browser itself, so there are no files to load.
const KEY = 'bac-sound'
const listeners = new Set()
let ctx = null
let on = false
try { on = localStorage.getItem(KEY) === 'on' } catch { /* stays off */ }

export function setSound(next) {
  on = next
  try { localStorage.setItem(KEY, next ? 'on' : 'off') } catch { /* lasts until reload */ }
  if (next) unlock()
  listeners.forEach((tell) => tell())
}
export const useSound = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell) }, () => on)

// Browsers stay silent until someone taps the page, and phones go silent again
// after a call or a locked screen. So any tap wakes the sound up.
function unlock() {
  try {
    ctx ??= new (window.AudioContext ?? window.webkitAudioContext)()
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
  } catch { /* no sound on this device */ }
}
document.addEventListener('click', () => on && unlock(), true)

export async function play(name, delay = 0) {
  if (!on || !ctx) return
  if (ctx.state !== 'running') await ctx.resume().catch(() => {})
  if (ctx.state === 'running') sounds[name](ctx, ctx.currentTime + delay)
}

function note(ctx, at, { from, to = from, length, volume = 0.2, type = 'sine', trill = 0 }) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + length)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012)
  if (trill) gain.gain.setValueAtTime(volume, at + length - 0.03) // hold, then stop, like a whistle
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(at)
  osc.stop(at + length)
  if (!trill) return
  const wobble = ctx.createOscillator()
  const depth = ctx.createGain()
  wobble.frequency.value = 34
  depth.gain.value = trill
  wobble.connect(depth).connect(osc.frequency)
  wobble.start(at)
  wobble.stop(at + length)
}
const peep = (ctx, at, length) => {
  note(ctx, at, { from: 2150, length, volume: 0.1, type: 'triangle', trill: 90 })
  note(ctx, at, { from: 2420, length, volume: 0.06, type: 'sine', trill: 110 })
}

export const sounds = {
  tick: (ctx, at) => note(ctx, at, { from: 1100, to: 700, length: 0.06, volume: 0.16, type: 'triangle' }),
  drum: (ctx, at) => note(ctx, at, { from: 170, to: 55, length: 0.28, volume: 0.5 }),
  pick: (ctx, at) => {
    note(ctx, at, { from: 170, to: 50, length: 0.32, volume: 0.5 })
    ;[523, 659, 784].forEach((from, i) => note(ctx, at + 0.08 + i * 0.07, { from, length: 0.5, volume: 0.1, type: 'triangle' }))
  },
  whistle: (ctx, at) => { peep(ctx, at, 0.14); peep(ctx, at + 0.22, 0.34) },
  fullTime: (ctx, at) => { peep(ctx, at, 0.25); peep(ctx, at + 0.4, 0.25); peep(ctx, at + 0.8, 0.9) },
}
