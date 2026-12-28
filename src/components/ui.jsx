import { useEffect, useState } from 'react'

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
  return <button type="button" className={className} onClick={copy}>{copied ? 'Copied' : children}</button>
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

export function Choice({ legend, name, options, value, onChange, required }) {
  return (
    <fieldset className="choice">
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
