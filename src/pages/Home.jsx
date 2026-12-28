import { Link } from 'react-router-dom'
import { myDrafts } from '../lib/myDrafts.js'
import { getSecrets } from '../lib/secrets.js'

const steps = [
  ['Sign up', 'Add your name, position and a fun fact.'],
  ['Join the room', 'Open the draft link on your phone on draft night.'],
  ['Watch the picks', 'Captains draft live against the clock.'],
]

export default function Home() {
  const drafts = myDrafts()
  return (
    <>
      <section className="hero">
        <h1>Draft night starts here.</h1>
        <p>Open the link from your group chat to sign up or join the draft room.</p>
      </section>
      {drafts.length > 0 && (
        <section className="card my-drafts">
          <h2>Drafts you’ve opened here</h2>
          <ul className="rows">
            {drafts.map(({ slug, name }) => (
              <li key={slug}>
                <div><strong>{name}</strong></div>
                <div className="row">
                  <Link className="btn" to={`/d/${slug}`}>Draft room</Link>
                  {getSecrets(slug).admin && <Link className="btn" to={`/d/${slug}/admin`}>Admin page</Link>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ol className="steps">
        {steps.map(([title, text]) => (
          <li className="card" key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </>
  )
}
