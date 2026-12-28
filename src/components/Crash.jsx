import { Component } from 'react'

// Shown if something in the page breaks, instead of a blank screen. The draft itself
// lives in the database, so reloading picks up exactly where things are.
export default class Crash extends Component {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch(error) { console.error(error) }
  componentDidUpdate(before) { if (before.page !== this.props.page && this.state.broken) this.setState({ broken: false }) }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <section className="hero">
        <h1>That wasn’t supposed to happen.</h1>
        <p>This page ran into a problem. The draft is safe, so reload to get back in.</p>
        <button type="button" className="btn primary big" onClick={() => location.reload()}>Reload</button>
      </section>
    )
  }
}
