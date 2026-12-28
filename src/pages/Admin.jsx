import { useEffect, useRef, useState } from 'react'
import Go, { useGo } from '../components/Go.jsx'
import Icon from '../components/Icon.jsx'
import { CaptainStatus } from '../components/Lobby.jsx'
import PlayerForm from '../components/PlayerForm.jsx'
import Scarf from '../components/Scarf.jsx'
import { ConfirmButton, CopyButton, ErrorText, Position, ShareButton, Skill } from '../components/ui.jsx'
import { call } from '../lib/api.js'
import { adminLink, captainLink, joinLink, roomLink } from '../lib/links.js'
import { still } from '../lib/motion.js'
import { forecast, plural } from '../lib/players.js'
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
        <Go className="btn" to={`/d/${draft.slug}`}>Go to the draft room</Go>
      </section>
    )
  }
  return <Office state={state} refresh={refresh} />
}

function Office({ state, refresh }) {
  const { draft, teams, me } = state
  const { captains } = useCrowd(draft, me.teamId)
  // Runs an admin function, then shows the result straight away.
  const admin = async (name, args) => {
    const result = await call(name, { p_secret: getSecrets(draft.slug).admin, ...args })
    await refresh()
    return result
  }
  const setup = draft.status === 'signup'
  return (
    <>
      <div className="page-head"><h1>{draft.name}</h1></div>
      <div className="columns">
        <div>
          {setup ? <KickOff state={state} admin={admin} captains={captains} /> : <Underway draft={draft} admin={admin} />}
          <Signups state={state} admin={admin} setup={setup} />
        </div>
        <div>
          <Captains state={state} admin={admin} setup={setup} captains={captains} />
          <Format key={JSON.stringify([draft.name, teams.length, draft.squadSize, draft.firstPickSeconds, draft.pickSeconds])}
            state={state} admin={admin} setup={setup} />
          <Links draft={draft} />
        </div>
      </div>
    </>
  )
}

// Everything that has to happen before the draft, in order.
function KickOff({ state: { draft, teams, players }, admin, captains }) {
  const { run, busy, error } = useAction()
  const go = useGo()
  const waiting = players.filter((p) => p.status === 'pending')
  const approved = players.filter((p) => p.status === 'approved').length
  const chosen = teams.filter((t) => t.captainId).length
  const ready = teams.filter((t) => captains[t.id] === 'ready').length
  const { picks, reserves, short } = forecast({ approved, teams: teams.length, squadSize: draft.squadSize })
  const canStart = chosen === teams.length && picks > 0
  const start = () => run(async () => {
    await admin('admin_start')
    go(`/d/${draft.slug}`)
  })
  const jump = (id, text) => (
    <button type="button" className="btn small" onClick={() => document.getElementById(id).scrollIntoView({ behavior: still() ? 'instant' : 'smooth' })}>{text}</button>
  )
  const steps = [
    ['Share the signup link', players.length > 0, players.length ? `${plural(players.length, 'person', 'people')} signed up so far.` : 'Post it in your group chat.',
      <ShareButton className="btn small" text={`Sign up for ${draft.name}. It takes a minute.`} url={joinLink(draft.slug)} copyLabel="Copy link">Share link</ShareButton>],
    ['Approve signups', approved > 0 && !waiting.length, `${approved} approved, ${waiting.length} waiting.`,
      waiting.length > 0 && jump('signups', 'Review')],
    ['Check the format', picks > 0 && !short, `${teams.length} teams of ${draft.squadSize}. ${short ? `You need ${plural(short, 'more player')} to fill every squad.`
      : reserves ? `${plural(reserves, 'player')} will be on the reserve list.` : 'Everyone gets a team.'}`, jump('format', 'Change')],
    ['Choose captains and send them their links', chosen === teams.length, `${chosen} of ${teams.length} chosen.`, jump('captains', chosen === teams.length ? 'See links' : 'Choose')],
    ['Start the draft', false, !canStart ? 'You can start once every team has a captain and there are players to pick.'
      : `${ready} of ${teams.length} captains say they’re ready.${waiting.length ? ` ${plural(waiting.length, 'signup')} still waiting won’t be in it.` : ''}`,
      <ConfirmButton className="btn primary" disabled={!canStart || busy} onConfirm={start}
        confirm={ready < teams.length ? `${teams.length - ready} not ready. Start anyway?` : 'Close signups and start?'}>Start the draft</ConfirmButton>],
  ]
  const next = steps.findIndex(([, done]) => !done)
  return (
    <section className="card">
      <h2>Kick-off checklist</h2>
      <ol className="checklist">
        {steps.map(([title, done, text, action], i) => (
          <li key={title} className={done ? 'done' : i === next ? 'next' : undefined}>
            <b className="mark">{done ? <Icon name="check" /> : i + 1}</b>
            <div>
              <strong>{title}{done && <span className="sr">, done</span>}</strong>
              <span className="muted">{text}</span>
            </div>
            {action}
          </li>
        ))}
      </ol>
      <ErrorText>{error}</ErrorText>
    </section>
  )
}

function Underway({ draft, admin }) {
  const { run, busy, error } = useAction()
  return (
    <section className="card">
      <h2>{{ live: 'The draft is on', paused: 'The draft is paused', done: 'The draft is done' }[draft.status]}</h2>
      <p className="muted">Signups and setup are locked. {draft.status !== 'done' && 'Pause, undo and pick for a captain from the draft room.'}</p>
      <ErrorText>{error}</ErrorText>
      <div className="row">
        <Go className="btn primary" to={`/d/${draft.slug}`}>Go to the draft room</Go>
        <ConfirmButton disabled={busy} confirm="Clear every pick and reopen signups?" onConfirm={() => run(() => admin('admin_reset'))}>Reset draft</ConfirmButton>
      </div>
    </section>
  )
}

function Links({ draft }) {
  return (
    <section className="card">
      <h2>Links</h2>
      <p className="muted">These two are for everyone.</p>
      <div className="row">
        <CopyButton className="btn small" text={joinLink(draft.slug)}>Copy signup link</CopyButton>
        <CopyButton className="btn small" text={roomLink(draft.slug)}>Copy draft room link</CopyButton>
      </div>
      <h3>Your admin link</h3>
      <p className="muted">Save this somewhere safe. It opens this page on another phone or computer. Anyone who has it controls the draft, so share it only with someone helping you run it.</p>
      <CopyButton className="btn small" text={adminLink(getSecrets(draft.slug).admin)}>Copy admin link</CopyButton>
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
          <Position id={p.position} also={p.position2} />
          <div>
            <span className="named"><strong>{p.name}</strong><Skill level={p.skill} />{captains.has(p.id) && <span className="tag">Captain</span>}</span>
            {(p.nickname || p.funFact) && <span className="muted">{[p.nickname && `“${p.nickname}”`, p.funFact].filter(Boolean).join(' ')}</span>}
          </div>
          <div className="row">
            <button type="button" className="btn small" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}>Edit</button>
            {setup && actions?.(p)}
          </div>
        </li>
      ))}
    </ul>
  )
  const pending = group('pending'), approved = group('approved'), declined = group('declined')
  return (
    <section className="card" id="signups">
      <h2>Signups</h2>
      <ErrorText>{error}</ErrorText>
      <div className="sub-head">
        <h3>Waiting for approval <span className="count">{pending.length}</span></h3>
        {setup && pending.length > 1 && (
          <div className="row">
            <ConfirmButton className="btn small" disabled={busy} confirm={`Decline all ${pending.length}?`}
              onConfirm={() => setStatus(pending, 'declined')}>Decline all</ConfirmButton>
            <button type="button" className="btn small primary" disabled={busy} onClick={() => setStatus(pending, 'approved')}>Approve all</button>
          </div>
        )}
      </div>
      {pending.length ? list(pending, (p) => <>{button(p, 'declined', 'Decline')}{button(p, 'approved', 'Approve', 'primary')}</>)
        : <p className="muted">Nobody is waiting. New signups appear here on their own.</p>}
      <h3>Approved <span className="count">{approved.length}</span></h3>
      {approved.length ? list(approved)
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
            {setup && editing.status === 'approved' && !captains.has(editing.id) && (
              <button type="button" className="btn" disabled={busy} onClick={async () => { await setStatus([editing], 'declined'); setEditing(null) }}>Remove from the draft</button>
            )}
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
    <section className="card" id="format">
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
          {plural(approved, 'approved player')} {approved === 1 ? 'makes' : 'make'} {plural(f.picks, 'pick')}.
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

function Captains({ state: { draft, teams, players, version }, admin, setup, captains }) {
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
    <section className="card" id="captains">
      <h2>Captains</h2>
      <p className="muted">Send each captain their own link. Anyone who has it can pick for that team. Changing a captain makes a new link.</p>
      <ErrorText>{error}</ErrorText>
      <ul className="captains managed">
        {teams.map((t) => (
          <li key={t.id} className={captains[t.id] ?? 'away'}>
            <Scarf text={t.name} colour={t.colour} height={40} label={t.name} />
            <select aria-label={`Captain of ${t.name}`} value={t.captainId ?? ''} disabled={!setup || busy}
              onChange={(e) => run(() => admin('admin_set_captain', { p_team_id: t.id, p_player_id: e.target.value || null }))}>
              <option value="">Choose a captain</option>
              {approved.filter((p) => p.id === t.captainId || !taken.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {t.captainId && links[t.id] && (
              <div className="row">
                <ShareButton className="btn small primary" url={captainLink(links[t.id])} copyLabel="Copy captain link"
                  text={`You’re captain of ${t.name} in ${draft.name}. This link is only for you.`}>Send link</ShareButton>
                <ConfirmButton className="btn small" disabled={busy} confirm="Replace? The old link stops working"
                  onConfirm={() => run(() => admin('admin_replace_link', { p_team_id: t.id }))}>New link</ConfirmButton>
                <CaptainStatus is={captains[t.id]} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
