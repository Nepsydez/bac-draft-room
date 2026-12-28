import { useCountdown } from '../lib/useCountdown.js'

const R = 44
const LENGTH = 2 * Math.PI * R

export default function PickClock({ state }) {
  const { phase, left, part } = useCountdown(state)
  const seconds = Math.ceil(left / 1000)
  const urgent = phase === 'over' || (phase === 'running' && seconds <= 5)
  const note = { reveal: 'next', paused: 'paused', over: 'time’s up' }[phase]
  return (
    <div className={`clock ${phase}${urgent ? ' urgent' : ''}`} role="timer" aria-label={`${seconds} seconds ${note ?? 'left'}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={R} />
        <circle className="hand" cx="50" cy="50" r={R} strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - part)} />
      </svg>
      <span aria-hidden="true"><b>{seconds}</b>{note && <small>{note}</small>}</span>
    </div>
  )
}
