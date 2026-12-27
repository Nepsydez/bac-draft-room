import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { call } from '../lib/api.js'
import { saveSecret } from '../lib/secrets.js'

// Opens a private link: remembers it on this device, then moves to a normal
// address so the secret isn't left on screen.
export default function OpenLink({ kind }) {
  const { secret } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState(null)

  useEffect(() => {
    let current = true
    call('get_draft_state', { p_secrets: [secret] }).then(
      ({ draft, me }) => {
        if (!current) return
        const matches = kind === 'admin' ? me.isAdmin : me.teamId
        if (!matches) return setError('This link no longer works. Ask the admin for a new one.')
        saveSecret(draft.slug, kind, secret)
        navigate(`/d/${draft.slug}${kind === 'admin' ? '/admin' : ''}`, { replace: true })
      },
      (e) => current && setError(e.message),
    )
    return () => { current = false }
  }, [kind, secret, navigate])

  if (!error) return <p className="loading" role="status">Opening your link…</p>
  return (
    <section className="hero">
      <h1>That link didn’t open.</h1>
      <p>{error}</p>
    </section>
  )
}
