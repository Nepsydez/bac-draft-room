const steps = [
  ['Sign up', 'Add your name, position and a fun fact.'],
  ['Join the room', 'Open the draft link on your phone on draft night.'],
  ['Watch the picks', 'Captains draft live against the clock.'],
]

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>Draft night starts here.</h1>
        <p>Open the link from your group chat to sign up or join the draft room.</p>
      </section>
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
