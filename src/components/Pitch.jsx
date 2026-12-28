import { useId } from 'react'
import { markings } from '../lib/pitch.js'

// The empty pitch, stretched to fill its box. People are placed on top as children.
export default function Pitch({ className = '', children, ...props }) {
  const id = useId()
  return (
    <div className={`arena ${className}`} {...props}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <clipPath id={`${id}t`}><path d={markings.turf} /></clipPath>
        <radialGradient id={`${id}l`} cx="50%" cy="40%" r="62%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.24" /><stop offset="0.55" stopColor="#fff" stopOpacity="0.05" /><stop offset="1" stopColor="#000" stopOpacity="0.34" />
        </radialGradient>
        <path className="boards" d={markings.boards} />
        <path className="turf" d={markings.turf} />
        <g clipPath={`url(#${id}t)`}>
          <path className="mown" d={markings.mown} />
          <path className="lines" d={markings.lines} />
        </g>
        <path className="edge" d={markings.turf} />
        <path className="kickplate" d={markings.kickplate} />
        <path className="rail" d={markings.rail} />
        <path className="goal" d={markings.goal} />
        <path className="net" d={markings.net} />
        <path fill={`url(#${id}l)`} d={markings.turf} />
        {markings.spots.map(({ x, y, near }) => <ellipse key={y} className="mark" cx={x} cy={y} rx={near * 0.9} ry={near * 0.7} />)}
      </svg>
      {children}
    </div>
  )
}
