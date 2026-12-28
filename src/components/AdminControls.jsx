import { call } from '../lib/api.js'
import { getSecrets } from '../lib/secrets.js'
import { useAction } from '../lib/useAction.js'
import Icon from './Icon.jsx'
import { ConfirmButton, ErrorText } from './ui.jsx'

// The admin's remote control, shown only to them.
export default function AdminControls({ state: { draft }, info: { last, player }, refresh }) {
  const { run, busy, error } = useAction()
  const admin = (name, args) => run(async () => {
    try { await call(name, { p_secret: getSecrets(draft.slug).admin, ...args }) } finally { await refresh() }
  })
  return (
    <div className="admin-controls" role="group" aria-label="Admin controls">
      {draft.status === 'live' && <button type="button" className="btn small" disabled={busy} onClick={() => admin('admin_pause')}><Icon name="pause" />Pause</button>}
      {draft.status === 'paused' && <button type="button" className="btn small primary" disabled={busy} onClick={() => admin('admin_resume')}><Icon name="play" />Resume</button>}
      {last && (
        <ConfirmButton key={last.pickNo} className="btn small" disabled={busy} confirm={`Undo ${player[last.playerId]?.name}?`}
          onConfirm={() => admin('admin_undo', { p_pick_no: last.pickNo })}><Icon name="undo" />Undo pick</ConfirmButton>
      )}
      {draft.status !== 'done' && <button type="button" className="btn small" disabled={busy} aria-pressed={draft.reactionsOn} onClick={() => admin('admin_set_reactions', { p_on: !draft.reactionsOn })}>
        Reactions {draft.reactionsOn ? 'on' : 'off'}
      </button>}
      <ErrorText>{error}</ErrorText>
    </div>
  )
}
