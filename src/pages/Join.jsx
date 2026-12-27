import { useState } from 'react'
import { Link } from 'react-router-dom'
import PlayerForm from '../components/PlayerForm.jsx'
import { call } from '../lib/api.js'

export default function Join({ state: { draft } }) {
  const [joined, setJoined] = useState(null)
  const room = <Link className="btn" to={`/d/${draft.slug}`}>See the draft room</Link>

  if (joined) {
    return (
      <section className="hero">
        <h1>You’re signed up, {joined.split(' ')[0]}.</h1>
        <p>You’ll show up in the draft room once the admin approves you. Use the same link on draft night.</p>
        {room}
      </section>
    )
  }
  if (draft.status !== 'signup') {
    return (
      <section className="hero">
        <h1>Signups are closed.</h1>
        <p>The {draft.name} draft has started, but you can still watch.</p>
        {room}
      </section>
    )
  }
  const save = async (player) => {
    await call('register_player', { p_slug: draft.slug, ...player })
    setJoined(player.p_name.trim())
    window.scrollTo(0, 0)
  }
  return (
    <section className="narrow">
      <h1>Sign up for {draft.name}</h1>
      <PlayerForm onSave={save} saveLabel="Sign me up" />
    </section>
  )
}
