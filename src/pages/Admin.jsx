import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CaptainList } from '../components/Lobby.jsx'
import PlayerForm from '../components/PlayerForm.jsx'
import { ConfirmButton, CopyButton, ErrorText } from '../components/ui.jsx'
import { call } from '../lib/api.js'
import { adminLink, captainLink, joinLink, roomLink } from '../lib/links.js'
import { forecast, label, positionText } from '../lib/players.js'
import { getSecrets } from '../lib/secrets.js'
import { useAction } from '../lib/useAction.js'
import { useCrowd } from '../lib/useCrowd.js'

export default function Admin({ state, refresh }) {
  const { draft, me } = state
  if (!me.isAdmin) {
    return (
      <section className="hero">
        <h1>This page is for the admin.</h1>
        <p>Open your private admin link on this device first.</p>
        <Link className="btn" to={`/d/${draft.slug}`}>Go to the draft room</Link>
      </section>
    )
  }
  // Runs an admin function, then shows the result straight away.
  const admin = async (name, args) => {
    const result = await call(name, { p_secret: getSecrets(draft.slug).admin, ...args })
    await refresh()
    return result
  }
  const setup = draft.status === 'signup'
  return (
    <>
      <div className="page-head">
        <h1>{draft.name} admin</h1>
        <Link className="btn" to={`/d/${draft.slug}`}>Draft room</Link>
      </div>
      {!setup && <p className="notice">The draft has started, so signups and setup are locked.</p>}
      <div className="columns">
        <div>
          <Share slug={draft.slug} />
          <Signups state={state} admin={admin} setup={setup} />
        </div>
        <div>
          <DraftNight state={state} admin={admin} setup={setup} />
          <Format key={JSON.stringify([draft.name, state.teams.length, draft.squadSize, draft.firstPickSeconds, draft.pickSeconds])}
            state={state} admin={admin} setup={setup} />
          <Captains state={state} admin={admin} setup={setup} />
        </div>
      </div>
    </>
  )
}

function DraftNight({ state: { draft, teams, players, me }, admin, setup }) {
  const { run, busy, error } = useAction()
  const { captains } = useCrowd(draft, me.teamId)
  const navigate = useNavigate()
  if (!setup) {
    return (
      <section className="card">
        <h2>Draft night</h2>
        <p className="muted">Pause, undo and pick for a captain from the draft room.</p>
        <ErrorText>{error}</ErrorText>
        <div className="row">
          <Link className="btn primary" to={`/d/${draft.slug}`}>Go to the draft room</Link>
          <ConfirmButton disabled={busy} confirm="Clear every pick and reopen signups?" onConfirm={() => run(() => admin('admin_reset'))}>Reset draft</ConfirmButton>
        </div>
      </section>
    )
  }
  const missing = teams.filter((t) => !t.captainId).length
  const waiting = players.filter((p) => p.status === 'pending').length
  const approved = players.filter((p) => p.status === 'approved').length
  const { picks, reserves, short } = forecast({ approved, teams: teams.length, squadSize: draft.squadSize })
  const ready = !missing && picks > 0
  const notReady = teams.filter((t) => captains[t.id] !== 'ready').length
  const notes = [
    missing && `Choose ${missing} more captain${missing > 1 ? 's' : ''}.`,
    !picks && 'Approve more players.',
    ready && `Ready: ${teams.length} teams and ${picks} picks.`,
    ready && short > 0 && `Squads will be ${short} player${short > 1 ? 's' : ''} short in total.`,
    ready && reserves > 0 && `${reserves} on the reserve list.`,
    waiting > 0 && `${waiting} signup${waiting > 1 ? 's are' : ' is'} still waiting and won’t be in the draft.`,
  ].filter(Boolean)
  const start = () => run(async () => {
    await admin('admin_start')
    navigate(`/d/${draft.slug}`)
  })
  return (
    <section className="card">
      <h2>Draft night</h2>
      <p className="muted">{notes.join(' ')}</p>
      <CaptainList teams={teams} players={players} captains={captains} />
      <ErrorText>{error}</ErrorText>
      <ConfirmButton className="btn primary" disabled={!ready || busy}
        confirm={notReady ? `${notReady} captain${notReady > 1 ? 's aren’t' : ' isn’t'} ready. Start anyway?` : 'Start now and close signups?'} onConfirm={start}>Start the draft</ConfirmButton>
    </section>
  )
}

function Share({ slug }) {
  return (
    <section className="card">
      <h2>Share with players</h2>
      <p className="muted">Post these in your group chat. They’re safe to share.</p>
      <div className="row">
        <CopyButton className="btn primary" text={joinLink(slug)}>Copy signup link</CopyButton>
        <CopyButton text={roomLink(slug)}>Copy draft room link</CopyButton>
      </div>
      <h3>Your admin link</h3>
      <p className="muted">Save this somewhere safe. It opens this page on another phone or computer. Anyone who has it controls the draft, so share it only with someone helping you run it.</p>
      <CopyButton text={adminLink(getSecrets(slug).admin)}>Copy admin link</CopyButton>
    </section>
  )
}

function Signups({ state: { players, teams }, admin, setup }) {
  const { run, busy, error } = useAction()
  const [editing, setEditing] = useState(null)
  const captains = new Set(teams.map((t) => t.captainId))
  const group = (status) => players.filter((p) => p.status === status)
  const setStatus = (list, status) =>
    run(() => admin('admin_set_player_status', { p_player_ids: list.map((p) => p.id), p_status: status }))
  const button = (p, status, text, extra = '') => (
    <button type="button" className={`btn small ${extra}`} disabled={busy} onClick={() => setStatus([p], status)}
      aria-label={`${text} ${p.name}`}>{text}</button>
  )
  const list = (items, actions) => (
    <ul className="rows">
      {items.map((p) => (
        <li key={p.id}>
          <div>
            <strong>{p.name}</strong>{captains.has(p.id) && <span className="tag">Captain</span>}
            <span className="muted">{positionText(p)}, {label(p.skill).toLowerCase()}</span>
            {(p.nickname || p.funFact) && <span className="muted">{[p.nickname && `“${p.nickname}”`, p.funFact].filter(Boolean).join(' ')}</span>}
          </div>
          <div className="row">
            <button type="button" className="btn small" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}>Edit</button>
            {setup && actions(p)}
          </div>
        </li>
      ))}
    </ul>
  )
  const pending = group('pending'), approved = group('approved'), declined = group('declined')
  return (
    <section className="card">
      <h2>Signups</h2>
      <ErrorText>{error}</ErrorText>
      <div className="sub-head">
        <h3>Waiting for approval <span className="count">{pending.length}</span></h3>
        {setup && pending.length > 1 && (
          <div className="row">
            <ConfirmButton className="btn small" disabled={busy} confirm={`Decline all ${pending.length}?`}
              onConfirm={() => setStatus(pending, 'declined')}>Decline all</ConfirmButton>
            <button type="button" className="btn small" disabled={busy} onClick={() => setStatus(pending, 'approved')}>Approve all</button>
          </div>
        )}
      </div>
      {pending.length ? list(pending, (p) => <>{button(p, 'declined', 'Decline')}{button(p, 'approved', 'Approve', 'primary')}</>)
        : <p className="muted">Nobody is waiting. New signups appear here on their own.</p>}
      <h3>Approved <span className="count">{approved.length}</span></h3>
      {approved.length ? list(approved, (p) => !captains.has(p.id) && button(p, 'declined', 'Remove'))
        : <p className="muted">Nobody is approved yet.</p>}
      {declined.length > 0 && (
        <details>
          <summary>Declined or removed ({declined.length})</summary>
          {list(declined, (p) => button(p, 'approved', 'Approve'))}
        </details>
      )}
      {editing && (
        <Dialog title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <PlayerForm player={editing} saveLabel="Save changes"
            onSave={async (args) => { await admin('admin_edit_player', { p_player_id: editing.id, ...args }); setEditing(null) }}>
            <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
          </PlayerForm>
        </Dialog>
      )}
    </section>
  )
}

function Dialog({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}

function Format({ state: { draft, teams, players }, admin, setup }) {
  const saved = {
    name: draft.name, teams: teams.length, squadSize: draft.squadSize,
    first: draft.firstPickSeconds, rest: draft.pickSeconds,
  }
  const [form, setForm] = useState(saved)
  const { run, busy, error } = useAction()
  const changed = Object.keys(saved).some((k) => String(form[k]) !== String(saved[k]))
  const number = (key, text, min, max) => (
    <label className="field">
      <span>{text}</span>
      <input type="number" inputMode="numeric" min={min} max={max} required value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  )
  const approved = players.filter((p) => p.status === 'approved').length
  const f = forecast({ approved, teams: Number(form.teams), squadSize: Number(form.squadSize) })
  const losing = teams.slice(Number(form.teams)).filter((t) => t.captainId)
  const submit = (e) => {
    e.preventDefault()
    run(() => admin('admin_configure', {
      p_name: form.name, p_team_count: Number(form.teams), p_squad_size: Number(form.squadSize),
      p_first_pick_seconds: Number(form.first), p_pick_seconds: Number(form.rest),
    }))
  }
  return (
    <section className="card">
      <h2>Format</h2>
      <form className="form" onSubmit={submit}>
        <fieldset disabled={!setup || busy}>
          <label className="field">
            <span>Draft name</span>
            <input value={form.name} maxLength={60} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <div className="pair">
            {number('teams', 'Teams', 2, 10)}
            {number('squadSize', 'Squad size, with captain', 2, 20)}
            {number('first', 'First pick, seconds', 5, 300)}
            {number('rest', 'Other picks, seconds', 5, 300)}
          </div>
        </fieldset>
        <p className="muted">
          {approved} approved players make {f.picks} picks.
          {f.reserves > 0 && ` ${f.reserves} more would be on the reserve list.`}
          {f.short > 0 && ` You need ${f.short} more to fill every squad.`}
        </p>
        {losing.length > 0 && <p className="muted">Saving removes {losing.map((t) => t.name).join(', ')} and frees up the captain.</p>}
        <ErrorText>{error}</ErrorText>
        {setup && <button className="btn primary" disabled={!changed || busy}>{busy ? 'Saving…' : 'Save format'}</button>}
      </form>
    </section>
  )
}

function Captains({ state: { draft, teams, players, version }, admin, setup }) {
  const { run, busy, error } = useAction()
  const [links, setLinks] = useState({})
  useEffect(() => {
    let current = true
    call('admin_get_links', { p_secret: getSecrets(draft.slug).admin }).then((l) => current && setLinks(l), () => {})
    return () => { current = false }
  }, [draft.slug, version])
  const taken = new Set(teams.map((t) => t.captainId))
  const approved = players.filter((p) => p.status === 'approved')
  return (
    <section className="card">
      <h2>Captains</h2>
      <p className="muted">Send each captain their own link. Anyone who has it can pick for that team. Changing a captain makes a new link.</p>
      <ErrorText>{error}</ErrorText>
      <ul className="rows">
        {teams.map((t) => (
          <li key={t.id} className="team" style={{ '--team': t.colour }}>
            <label className="field">
              <span>{t.name}</span>
              <select value={t.captainId ?? ''} disabled={!setup || busy}
                onChange={(e) => run(() => admin('admin_set_captain', { p_team_id: t.id, p_player_id: e.target.value || null }))}>
                <option value="">Choose a captain</option>
                {approved.filter((p) => p.id === t.captainId || !taken.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            {t.captainId && links[t.id] && (
              <div className="row">
                <CopyButton className="btn small" text={captainLink(links[t.id])}>Copy captain link</CopyButton>
                <ConfirmButton disabled={busy} confirm="Replace? The old link stops working"
                  onConfirm={() => run(() => admin('admin_replace_link', { p_team_id: t.id }))}>New link</ConfirmButton>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
