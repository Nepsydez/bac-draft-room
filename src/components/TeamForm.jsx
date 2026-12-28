import { useState } from 'react'
import { call } from '../lib/api.js'
import { kits } from '../lib/kits.js'
import { getSecrets } from '../lib/secrets.js'
import { useAction } from '../lib/useAction.js'
import Scarf from './Scarf.jsx'
import Shirt from './Shirt.jsx'
import { ErrorText } from './ui.jsx'

// Lets a captain name their team and choose its kit before the draft.
export default function TeamForm({ team, teams, slug, refresh, onSaved }) {
  const [name, setName] = useState(team.name)
  const [colour, setColour] = useState(team.colour)
  const { run, busy, error } = useAction()
  const taken = new Map(teams.filter((t) => t.id !== team.id).map((t) => [t.colour, t.name]))
  const submit = (e) => {
    e.preventDefault()
    run(async () => {
      await call('update_team', { p_secret: getSecrets(slug).captain, p_name: name, p_colour: colour })
      await refresh()
      onSaved()
    })
  }
  return (
    <form className="form card team-form" onSubmit={submit}>
      <Scarf text={name} colour={colour} height={58} />
      <label className="field">
        <span>Team name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required />
      </label>
      <fieldset className="kits">
        <legend>Kit</legend>
        <div>
          {Object.entries(kits).map(([c, kit]) => (
            <label key={c} title={taken.has(c) ? `Taken by ${taken.get(c)}` : kit.name}>
              <input type="radio" name="colour" checked={colour === c} disabled={taken.has(c)} onChange={() => setColour(c)} aria-label={kit.name + (taken.has(c) ? `, taken by ${taken.get(c)}` : '')} />
              <Shirt colour={c} />
              {taken.has(c) && <small>Taken</small>}
            </label>
          ))}
        </div>
      </fieldset>
      <ErrorText>{error}</ErrorText>
      <button className="btn primary" disabled={busy || (name === team.name && colour === team.colour)}>{busy ? 'Saving…' : 'Save team'}</button>
    </form>
  )
}
