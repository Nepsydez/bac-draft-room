import Go from '../components/Go.jsx'
import Pitch from '../components/Pitch.jsx'
import Scarf from '../components/Scarf.jsx'
import Shirt from '../components/Shirt.jsx'
import { myDrafts } from '../lib/myDrafts.js'
import { lineUp } from '../lib/pitch.js'
import { shortPosition } from '../lib/players.js'
import { getSecrets } from '../lib/secrets.js'

const steps = [
  ['Sign up', 'Add your name, position and a fun fact.'],
  ['Join the room', 'Open the draft link on your phone on draft night.'],
  ['Watch the picks', 'Captains draft live against the clock.'],
]
// A club line-up to welcome people, back to front.
const { places, rows } = lineUp({ Forward: [null, null], Midfield: [null, null, null], Defense: [null, null], GK: [null] })

export default function Home() {
  const drafts = myDrafts()
  return (
    <>
      <div className="halves bleed">
        <Scarf design="half" side="baltimore" text="Baltimore" label="A knitted scarf. One half says Baltimore, above a row of rowhouses." />
        <Scarf design="half" side="nepal" text="Nepal" label="The other half says Nepal, above the Himalaya." />
      </div>
      <div className="home">
        <section className="hero">
          <h1>Let’s pick teams, hon.</h1>
          <p>This is where Baltimore Athletic Club picks its teams. Open the link from your group chat to sign up or join the draft room.</p>
        </section>
        {drafts.length > 0 && (
          <section className="card my-drafts">
            <h2>Drafts you’ve opened here</h2>
            <ul className="rows">
              {drafts.map(({ slug, name }) => (
                <li key={slug}>
                  <div><strong>{name}</strong></div>
                  <div className="row">
                    <Go className="btn primary" to={`/d/${slug}`}>Draft room</Go>
                    {getSecrets(slug).admin && <Go className="btn" to={`/d/${slug}/admin`}>Admin page</Go>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="home-pitch" aria-hidden="true">
          <Pitch>
            <div className="line-up" style={{ '--rows': rows, '--most': 3 }}>
              {places.map(({ line, x, y, near }, i) => (
                <div key={i} className="stand" style={{ left: `${x}%`, top: `${y}%`, '--near': near, '--turn': places.length - i }}>
                  <span className="spot"><Shirt number={places.length - i} /><b>{shortPosition[line]}</b></span>
                </div>
              ))}
            </div>
          </Pitch>
        </div>
      </div>
      <ol className="steps">
        {steps.map(([title, text], i) => (
          <li key={title}>
            <b className="ball">{i + 1}</b>
            <div>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}
