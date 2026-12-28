import { useState } from 'react'
import { shortName } from '../lib/draft.js'
import { partSpot } from '../lib/pitch.js'
import { positions, skillHints, skills } from '../lib/players.js'
import { useAction } from '../lib/useAction.js'
import Pitch from './Pitch.jsx'
import Shirt, { OpenShirt } from './Shirt.jsx'
import { Choice, ErrorText, Skill } from './ui.jsx'

const blank = { name: '', position: '', position2: '', skill: '', nickname: '', funFact: '' }

// Used for signing up and for the admin's edits. onSave gets the function arguments.
// "onPitch" is for signing up: you choose your position by standing in it.
export default function PlayerForm({ player, onSave, saveLabel, onPitch, children }) {
  const [form, setForm] = useState(() =>
    Object.fromEntries(Object.keys(blank).map((k) => [k, player?.[k] ?? ''])))
  const { run, busy, error } = useAction()
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))
  const text = (key) => ({ value: form[key], onChange: (e) => set(key)(e.target.value) })
  const second = form.position2 === form.position ? '' : form.position2

  const submit = (e) => {
    e.preventDefault()
    run(() => onSave({
      p_name: form.name,
      p_position: form.position,
      p_position2: second || null,
      p_skill: form.skill,
      p_nickname: form.nickname || null,
      p_fun_fact: form.funFact || null,
    }))
  }

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span>Full name</span>
        <input {...text('name')} autoComplete="name" minLength={2} maxLength={60} required />
      </label>
      {onPitch ? <Zones name={form.name} value={form.position} second={second} onChange={set('position')} />
        : <Choice legend="Main position" name="position" options={positions} value={form.position} onChange={set('position')} required />}
      <Choice legend={onPitch ? 'Can you play anywhere else?' : 'Second position'} name="position2" value={second} onChange={set('position2')}
        options={[['', onPitch ? 'No' : 'None'], ...positions.filter(([id]) => id !== form.position)]} />
      <Choice legend={onPitch ? 'How good are you?' : 'Skill level'} name="skill" className="skills" value={form.skill} onChange={set('skill')} required
        options={skills.map(([id, name]) => [id, <><Skill level={id} /><b>{name}</b>{onPitch && <small>{skillHints[id]}</small>}</>])} />
      {onPitch && <p className="hint">Only captains and the admin see this, so be honest.</p>}
      <label className="field">
        <span>Nickname (optional)</span>
        <input {...text('nickname')} maxLength={30} />
      </label>
      <label className="field">
        <span>Fun fact (optional)</span>
        <textarea {...text('funFact')} maxLength={140} rows={2} />
        <small>Shown to everyone when you’re picked. {140 - form.funFact.length} characters left.</small>
      </label>
      <ErrorText>{error}</ErrorText>
      <div className="row">
        <button className={`btn primary${onPitch ? ' big' : ''}`} disabled={busy}>{busy ? 'Saving…' : saveLabel}</button>
        {children}
      </div>
    </form>
  )
}

// The pitch, split into four. Tap a part and your shirt runs over to it.
function Zones({ name, value, second, onChange }) {
  const place = (position) => {
    const part = positions.findIndex(([id]) => id === position)
    const { x, y, near } = partSpot(part < 0 ? 1.5 : part)
    return { left: `${x}%`, top: `${y}%`, '--near': near }
  }
  return (
    <fieldset className="zones">
      <legend>Where do you play?</legend>
      <p className="hint">Tap a spot on the pitch.</p>
      <Pitch>
        {positions.map(([id, text], i) => (
          <label key={id} style={{ '--row': i }}>
            <input type="radio" name="position" value={id} checked={value === id} required onChange={() => onChange(id)} />
            <span>{text}</span>
          </label>
        ))}
        <div className="line-up" style={{ '--rows': 4, '--most': 3 }} aria-hidden="true">
          {second && <div className="stand also" style={place(second)}><span className="spot"><OpenShirt /></span></div>}
          <div className="stand" style={place(value)}>
            <span className="spot"><Shirt name={name.trim() || 'You'} number="?" /><b>{name.trim() ? shortName(name) : 'You'}</b></span>
          </div>
        </div>
      </Pitch>
    </fieldset>
  )
}
