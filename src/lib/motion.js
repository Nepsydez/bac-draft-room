import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

// Movement used around the app. People who ask their phone for less motion get none of it.
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const SETTLE = 'cubic-bezier(0.2, 0.9, 0.25, 1)'

// Changes the page with a cross-fade, on browsers that can.
export function swap(change) {
  if (!document.startViewTransition || still()) return change()
  document.startViewTransition(() => flushSync(change))
}

// Slides the items of a list to their new places instead of letting them jump. Each item
// needs a data-key. It moves things only when "signal" changes, so typing in a search
// box stays calm.
export function useGlide(signal) {
  const list = useRef(null), before = useRef({ signal, places: new Map() })
  useLayoutEffect(() => {
    const items = [...(list.current?.children ?? [])]
    const places = new Map(items.map((el) => [el.dataset.key, [el.offsetLeft, el.offsetTop]]))
    const was = before.current
    before.current = { signal, places }
    if (was.signal === signal || !was.places.size || still()) return
    for (const el of items) {
      const from = was.places.get(el.dataset.key), [x, y] = places.get(el.dataset.key)
      if (!from) el.animate([{ opacity: 0, transform: 'scale(0.7)' }, {}], { duration: 260, easing: SETTLE })
      else if (from[0] !== x || from[1] !== y) {
        el.animate([{ transform: `translate(${from[0] - x}px, ${from[1] - y}px)` }, {}], { duration: 420, easing: SETTLE })
      }
    }
  })
  return list
}

export const FLIGHT_MS = 640

// Throws a copy of a shirt from one place on the screen to another.
export function fly(shirt, target) {
  if (still() || !shirt || !target) return
  const from = shirt.getBoundingClientRect(), to = target.getBoundingClientRect()
  if (!from.width || !to.width) return
  const copy = shirt.cloneNode(true)
  Object.assign(copy.style, {
    position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    margin: 0, zIndex: 60, pointerEvents: 'none', transformOrigin: '0 0', animation: 'none',
  })
  document.body.append(copy)
  const x = to.left + to.width / 2 - from.left, y = to.top + to.height / 2 - from.top, size = Math.min(1, to.width / from.width)
  const at = (part, lift, scale, turn) => `translate(${x * part}px, ${y * part - lift}px) scale(${scale}) rotate(${turn}deg) translate(${-50 * part}%, ${-50 * part}%)`
  const flight = copy.animate([
    { transform: at(0, 0, 1, 0), easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
    { transform: at(0.5, 70, 0.4 + size * 0.6, -10), offset: 0.5, easing: 'cubic-bezier(0.4, 0, 0.8, 0.7)' },
    { transform: at(1, 0, size, 0) },
  ], { duration: FLIGHT_MS })
  flight.onfinish = flight.oncancel = () => copy.remove()
}

// Holds on to something for a moment after it's gone, so it has time to leave.
export function useLinger(now, ms) {
  const [held, setHeld] = useState(now)
  useEffect(() => {
    if (now) return setHeld(now)
    const timer = setTimeout(() => setHeld(null), still() ? 0 : ms)
    return () => clearTimeout(timer)
  }, [now, ms])
  return { item: now ?? held, leaving: !now && !!held }
}

// A short buzz. Only Android phones do this, and only after the page has been tapped.
export function buzz(pattern) {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern)
}
