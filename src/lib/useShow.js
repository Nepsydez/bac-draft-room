import confetti from 'canvas-confetti'
import { useEffect, useState } from 'react'
import { showAt } from './draft.js'
import { buzz } from './motion.js'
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
const marigolds = ['#ffb81c', '#ff8a00', '#dc143c', '#ffffff'] // and rhododendron petals
const burst = (colors, x, angle, y = 0.9) => confetti({ particleCount: 90, spread: 70, startVelocity: 55, angle, origin: { x, y }, colors, disableForReducedMotion: true })

// "yourTeam" is set when the player being shown is you.
export function useShowEffects({ show, teams, myPickNo, yourTeam }) {
  const { kind, until, shown } = show
  useEffect(() => {
    if (kind === 'pick') {
      play('drum')
      play('drum', 0.24)
      play('pick', 0.62) // as the shirt lands
      if (yourTeam) {
        const timer = setTimeout(() => {
          burst([yourTeam.colour, ...marigolds], 0, 60)
          burst([yourTeam.colour, ...marigolds], 1, 120)
          buzz([80, 60, 80, 60, 300])
        }, 640)
        return () => clearTimeout(timer)
      }
    }
    if (kind === 'done') {
      play('fullTime')
      const colors = [...teams.map((t) => t.colour), ...marigolds]
      burst(colors, 0, 60)
      burst(colors, 1, 120)
    }
  }, [kind, kind === 'order' ? null : until])
  useEffect(() => {
    if (kind === 'order' && shown) play(shown === teams.length ? 'pick' : 'drum')
  }, [kind, shown])
  useEffect(() => {
    if (!myPickNo) return
    play('whistle', 0.7) // after the sound of the pick before
    buzz([200, 100, 200])
  }, [myPickNo])
}
