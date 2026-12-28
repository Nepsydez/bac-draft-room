import confetti from 'canvas-confetti'
import { useEffect, useState } from 'react'
import { showAt } from './draft.js'
import { play } from './sound.js'

// The current moment: the order reveal, a pick reveal or the finish. See showAt.
export function useShow(state) {
  const [, again] = useState(0)
  const show = showAt(state, Date.now() + state.clockOffset)
  useEffect(() => {
    if (!show.until) return
    const timer = setTimeout(() => again((n) => n + 1), Math.max(0, show.until - Date.now() - state.clockOffset) + 20)
    return () => clearTimeout(timer)
  }, [show.until, state.clockOffset])
  return show
}

// Sounds, vibration and confetti to go with it.
export function useShowEffects({ show, teams, myPickNo }) {
  const { kind, until, shown } = show
  useEffect(() => {
    if (kind === 'pick') play('pick')
    if (kind === 'done') {
      play('fullTime')
      const colors = teams.map((t) => t.colour)
      const burst = (x, angle) => confetti({ particleCount: 90, spread: 70, startVelocity: 55, angle, origin: { x, y: 0.9 }, colors, disableForReducedMotion: true })
      burst(0, 60)
      burst(1, 120)
    }
  }, [kind, kind === 'order' ? null : until])
  useEffect(() => {
    if (kind === 'order' && shown) play(shown === teams.length ? 'pick' : 'drum')
  }, [kind, shown])
  useEffect(() => {
    if (!myPickNo) return
    play('whistle', 0.7) // after the sound of the pick before
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([200, 100, 200]) // phones allow this only after a tap
  }, [myPickNo])
}
