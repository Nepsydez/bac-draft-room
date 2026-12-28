import { useState } from 'react'
import { call } from '../lib/api.js'
import { getSecrets } from '../lib/secrets.js'
import { useAction } from '../lib/useAction.js'
import { ErrorText } from './ui.jsx'

const colours = {
  '#d6333a': 'Red', '#3b82f6': 'Blue', '#22a06b': 'Green', '#e0a526': 'Gold', '#8b5cf6': 'Purple',
  '#ea6a1f': 'Orange', '#0ea5b7': 'Teal', '#d6478f': 'Pink', '#7a8b2f': 'Olive', '#64748b': 'Grey',
}

// Lets a captain name their team before the draft.
export default function TeamForm({ team, teams, slug, refresh }) {
  const [name, setName] = useState(team.name)
  const [colour, setColour] = useState(team.colour)
  const { run, busy, error } = useAction()
  const taken = new Set(teams.filter((t) => t.id !== team.id).map((t) => t.colour))
  const submit = (e) => {
    e.preventDefault()
    run(async () => {
      await call('update_team', { p_secret: getSecrets(slug).captain, p_name: name, p_colour: colour })
      await refresh()
    })
  }
  return (
    <details className="card">
      <summary>You’re captain of <strong>{team.name}</strong>. Change the name or colour</summary>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span>Team name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required />
        </label>
        <fieldset className="swatches">
          <legend>Team colour</legend>
          <div>
            {Object.entries(colours).filter(([c]) => !taken.has(c)).map(([c, text]) => (
              <label key={c} style={{ '--team': c }}>
                <input type="radio" name="colour" checked={colour === c} onChange={() => setColour(c)} aria-label={text} />
                <span />
              </label>
            ))}
          </div>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <button className="btn primary" disabled={busy || (name === team.name && colour === team.colour)}>{busy ? 'Saving…' : 'Save team'}</button>
      </form>
    </details>
  )
}
