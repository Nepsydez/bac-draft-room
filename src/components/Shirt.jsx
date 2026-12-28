import { useId } from 'react'
import { inkOn, shirtName } from '../lib/draft.js'
import { kits } from '../lib/kits.js'

const TORSO = 'M47 9Q64 16 81 9L100 15Q97 30 98 47Q95 62 96 84L98 117Q64 125 30 117L32 84Q33 62 30 47Q31 30 28 15Z'
const SLEEVES = 'M100 15Q111 19 115 30L125 50L106 60L98 47Q97 30 100 15ZM28 15Q17 19 13 30L3 50L22 60L30 47Q31 30 28 15Z'
const OUTLINE = 'M47 9Q64 16 81 9L100 15Q111 19 115 30L125 50L106 60L98 47Q95 62 96 84L98 117Q64 125 30 117L32 84Q33 62 30 47L22 60L3 50L13 30Q17 19 28 15Z'
const COLLAR = 'M46 9Q64 18 82 9'
const club = { body: '#ffffff', ink: '#7a1029', trim: '#7a1029' }

// The outline of a shirt nobody is wearing yet.
export const OpenShirt = () => <svg className="shirt open-shirt" viewBox="0 0 128 126" aria-hidden="true"><path d={OUTLINE} /></svg>

// Shared by every shirt on the page, so it's drawn once, next to the app's root.
export function ShirtParts() {
  return (
    <svg className="parts" width="0" height="0" aria-hidden="true">
      <clipPath id="shirt-torso"><path d={TORSO} /></clipPath>
      <linearGradient id="shirt-round">
        {[[0, 0.26], [0.16, 0.07], [0.36, 0], [0.66, 0], [0.86, 0.08], [1, 0.28]].map(([at, dark]) => <stop key={at} offset={at} stopOpacity={dark} />)}
      </linearGradient>
    </svg>
  )
}

// The back of a shirt. With no team colour, it's the club's own white, maroon and gold.
export default function Shirt({ name = '', number, colour, className = '' }) {
  const arc = useId()
  const ink = colour ? inkOn(colour) : club.ink
  const { body, trim } = colour ? { body: colour, trim: ink } : club
  const back = shirtName(name).toUpperCase()
  const wide = String(number).length > 2 // a position instead of a number
  return (
    <svg className={`shirt ${className}`} viewBox="0 0 128 126" aria-hidden="true">
      <path fill={body} d={SLEEVES} />
      <path fill={colour ? '#0002' : '#0000000d'} d={SLEEVES} />
      <path fill={body} d={TORSO} />
      <g clipPath="url(#shirt-torso)">
        {/* A lighter or darker shade of the same colour, so the number stays easy to read. */}
        {colour ? <path fill={ink === '#ffffff' ? '#0000002e' : '#ffffff42'} d={kits[colour]?.pattern} />
          : <path fill="#ffb81c" d="M99 52V108Q84 88 99 52ZM29 52V108Q44 88 29 52Z" />}
      </g>
      <path fill="url(#shirt-round)" d={TORSO} />
      <path fill="#0000001f" d="M98 47Q85 58 80 82Q88 66 97 60ZM30 47Q43 58 48 82Q40 66 31 60ZM97 114Q82 108 78 94Q86 106 97 104ZM31 114Q46 108 50 94Q42 106 31 104Z" />
      <path fill="#ffffff40" d="M52 13Q39 16 33 27Q44 18 57 17ZM76 13Q89 16 95 27Q84 18 71 17Z" />
      {/* A fine edge, so white collars and cuffs don't disappear on a white page. */}
      {trim === '#ffffff' && <path fill="none" stroke="#00000059" strokeWidth="7" d={COLLAR} />}
      <path fill={trim} stroke={trim === '#ffffff' ? '#00000059' : undefined} strokeWidth="2" paintOrder="stroke" d="M125 50L106 60L103 55.200L122.300 44.800ZM3 50L22 60L25 55.200L5.700 44.800Z" />
      <path fill="none" stroke={trim} strokeWidth="5" d={COLLAR} />
      <path id={arc} fill="none" d="M32 48Q64 31 96 48" />
      <g fill={ink} textAnchor="middle">
        <text className="shirt-name" fontSize={Math.min(17, 124 / Math.max(1, back.length))}><textPath href={`#${arc}`} startOffset="50%">{back}</textPath></text>
        <text className="shirt-number" x="64" y={wide ? 92 : 101} fontSize={wide ? 40 : 60}>{number}</text>
      </g>
    </svg>
  )
}
