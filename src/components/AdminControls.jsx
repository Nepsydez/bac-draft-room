import { call } from '../lib/api.js'
import { getSecrets } from '../lib/secrets.js'
import { useAction } from '../lib/useAction.js'
import { ConfirmButton, ErrorText } from './ui.jsx'

export default function AdminControls({ state: { draft }, info: { last, player }, refresh }) {
  const { run, busy, error } = useAction()
  const admin = (name, args) => run(async () => {
    try { await call(name, { p_secret: getSecrets(draft.slug).admin, ...args }) } finally { await refresh() }
  })
  return (
    <div className="admin-controls">
      <div className="row">
        <span className="muted">Admin</span>
        {draft.status === 'live' && <button type="button" className="btn small" disabled={busy} onClick={() => admin('admin_pause')}>Pause</button>}
        {draft.status === 'paused' && <button type="button" className="btn small primary" disabled={busy} onClick={() => admin('admin_resume')}>Resume</button>}
        {last && (
          <ConfirmButton key={last.pickNo} className="btn small" disabled={busy} confirm={`Undo ${player[last.playerId]?.name}?`}
            onConfirm={() => admin('admin_undo', { p_pick_no: last.pickNo })}>Undo last pick</ConfirmButton>
        )}
        <button type="button" className="btn small" disabled={busy} onClick={() => admin('admin_set_reactions', { p_on: !draft.reactionsOn })}>
          Turn reactions {draft.reactionsOn ? 'off' : 'on'}
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  )
}
