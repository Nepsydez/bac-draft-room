import { useState } from 'react'
import { positions, skills } from '../lib/players.js'
import { useAction } from '../lib/useAction.js'
import { Choice, ErrorText } from './ui.jsx'

const blank = { name: '', position: '', position2: '', skill: '', nickname: '', funFact: '' }

// Used for signing up and for the admin's edits. onSave gets the function arguments.
export default function PlayerForm({ player, onSave, saveLabel, children }) {
  const [form, setForm] = useState(() =>
    Object.fromEntries(Object.keys(blank).map((k) => [k, player?.[k] ?? ''])))
  const { run, busy, error } = useAction()
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))
  const text = (key) => ({ value: form[key], onChange: (e) => set(key)(e.target.value) })

  const submit = (e) => {
    e.preventDefault()
    run(() => onSave({
      p_name: form.name,
      p_position: form.position,
      p_position2: form.position2 === form.position ? null : form.position2 || null,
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
      <Choice legend="Main position" name="position" options={positions} value={form.position} onChange={set('position')} required />
      <Choice legend="Second position (optional)" name="position2" value={form.position2} onChange={set('position2')}
        options={[['', 'None'], ...positions.filter(([id]) => id !== form.position)]} />
      <Choice legend="Skill level" name="skill" options={skills} value={form.skill} onChange={set('skill')} required />
      <p className="hint">Only captains and the admin see your skill level.</p>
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
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : saveLabel}</button>
        {children}
      </div>
    </form>
  )
}
