import Scarf from './Scarf.jsx'

// The time left: a big number, and the team's scarf coming undone. Between picks the
// scarf knits itself back up. After the last pick the clock is off and the scarf is whole.
export default function PickClock({ clock: { phase, left, part }, colour, yarn }) {
  const seconds = Math.ceil(left / 1000)
  const note = { reveal: 'next', paused: 'paused', over: 'time’s up' }[phase]
  const last = phase === 'running' && seconds <= 5
  return (
    <>
      {phase !== 'off' && (
        <div className={`clock ${phase}`} role="timer" aria-label={`${seconds} seconds ${note ?? 'left'}`}>
          <b key={seconds} className={last ? 'beat' : phase === 'running' ? 'tick' : undefined} aria-hidden="true">{seconds}</b>
          {note && <small aria-hidden="true">{note}</small>}
        </div>
      )}
      <Scarf design="clock" colour={colour} height={22} part={{ off: 1, reveal: Math.max(0, 1 - left / 3000) }[phase] ?? part} yarn={yarn} />
    </>
  )
}
