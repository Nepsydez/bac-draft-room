import Go from '../components/Go.jsx'

export default function NotFound() {
  return (
    <section className="hero">
      <h1>Offside.</h1>
      <p>That link doesn’t work. Check that you copied all of it, or ask your league admin for a new one.</p>
      <Go className="btn" to="/">Go to the start</Go>
    </section>
  )
}
