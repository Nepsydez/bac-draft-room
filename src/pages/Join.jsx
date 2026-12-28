import { useState } from 'react'
import Go from '../components/Go.jsx'
import Pitch from '../components/Pitch.jsx'
import PlayerForm from '../components/PlayerForm.jsx'
import Shirt from '../components/Shirt.jsx'
import { call } from '../lib/api.js'
import { buzz, swap } from '../lib/motion.js'
import { setYou, useYou } from '../lib/you.js'

export default function Join({ state: { draft, players } }) {
  const you = useYou(draft.slug)
  const [joined, setJoined] = useState(null) // the name that just signed up
  const [another, setAnother] = useState(false)
  const room = <Go className="btn primary big" to={`/d/${draft.slug}`}>Go to the draft room</Go>
  const known = players.find((p) => p.id === you)

  if (draft.status !== 'signup' && !joined) {
    return (
      <section className="hero">
        <h1>Signups are closed.</h1>
        <p>The {draft.name} draft has started, but you can still watch.</p>
        {room}
      </section>
    )
  }
  if (joined || (you && !another)) {
    const name = joined ?? known?.name
    return (
      <section className="signed">
        <div className="signed-shirt" aria-hidden="true">
          <Pitch />
          <Shirt key={joined} name={name ?? 'You'} number="?" />
        </div>
        <div>
          <h1 tabIndex={-1} ref={focusOnce}>You’re {joined ? 'signed up' : 'already signed up'}{name && `, ${name.split(' ')[0]}`}.</h1>
          <p>{known ? 'You’re in the draft. ' : 'The admin still has to approve you. '}Your number will be the pick you go at. Come back to this link on draft night to see who picks you.</p>
          <div className="row">
            {room}
            <button type="button" className="btn" onClick={() => swap(() => { setJoined(null); setAnother(true); window.scrollTo(0, 0) })}>Sign up someone else</button>
          </div>
        </div>
      </section>
    )
  }
  const save = async (player) => {
    const id = await call('register_player', { p_slug: draft.slug, ...player })
    buzz([60, 40, 120])
    // The first person to sign up here is probably the owner of this phone.
    if (!you) setYou(draft.slug, id)
    swap(() => { setJoined(player.p_name.trim()); window.scrollTo(0, 0) })
  }
  return (
    <section className="narrow">
      <h1>Sign up for {draft.name}</h1>
      <div className="card">
        <PlayerForm key={another} onSave={save} saveLabel="Sign me up" onPitch />
      </div>
    </section>
  )
}

// Moves screen readers to the news once the form is gone.
const focusOnce = (el) => el?.focus({ preventScroll: true })
