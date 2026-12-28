import { useEffect, useState } from 'react'
import { label, shortPosition, skills } from '../lib/players.js'
import Icon from './Icon.jsx'

export function ErrorText({ children }) {
  return children ? <p className="error" role="alert">{children}</p> : null
}

// Copies text, and shows it to copy by hand if the browser says no.
export function CopyButton({ text, children, className = 'btn' }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      window.prompt('Copy this link:', text)
    }
  }
  return <button type="button" className={className} onClick={copy}><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : children}</button>
}

// Opens the phone's own share menu, to send a link straight to a chat. Computers
// mostly don't have one, so there it copies instead.
const canShare = typeof navigator !== 'undefined' && !!navigator.share && matchMedia('(pointer: coarse)').matches
export function ShareButton({ text, url, children, copyLabel, className = 'btn' }) {
  if (!canShare) return <CopyButton className={className} text={url}>{copyLabel}</CopyButton>
  const share = () => navigator.share({ text, url }).catch(() => {}) // closing the menu counts as an error
  return <button type="button" className={className} onClick={share}><Icon name="share" />{children}</button>
}

// Needs a second tap to go ahead, for things that are hard to take back.
export function ConfirmButton({ onConfirm, confirm, children, className = 'btn', ...props }) {
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (!asking) return
    const t = setTimeout(() => setAsking(false), 5000)
    return () => clearTimeout(t)
  }, [asking])
  return (
    <button type="button" className={asking ? `${className} danger` : className} {...props}
      onClick={() => { if (asking) onConfirm(); setAsking(!asking) }}>
      {asking ? confirm : children}
    </button>
  )
}

export function Choice({ legend, name, options, value, onChange, required, className = '' }) {
  return (
    <fieldset className={`choice ${className}`}>
      <legend>{legend}</legend>
      <div>
        {options.map(([id, text]) => (
          <label key={id}>
            <input type="radio" name={name} value={id} checked={value === id} required={required} onChange={() => onChange(id)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// Position codes, each in its own colour so a list can be scanned quickly.
export const Position = ({ id, also }) => (
  <span className="positions">
    <abbr className={`pos ${id}`} title={label(id)}>{shortPosition[id]}</abbr>
    {also && <abbr className={`pos also ${also}`} title={`Also ${label(also).toLowerCase()}`}>{shortPosition[also]}</abbr>}
  </span>
)

// Skill as one to three bars.
export function Skill({ level }) {
  const bars = skills.findIndex(([id]) => id === level) + 1
  return <span className="skill" role="img" aria-label={label(level)} title={label(level)}>{[1, 2, 3].map((n) => <i key={n} className={n <= bars ? 'on' : undefined} />)}</span>
}
