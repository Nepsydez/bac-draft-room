import { useParams } from 'react-router-dom'
import { useDraft } from '../lib/useDraft.js'

// Loads a draft and passes it to a page, handling "loading" and "no such draft".
export default function DraftPage({ page: Page }) {
  const { slug } = useParams()
  const { state, error, refresh } = useDraft(slug)
  if (!state) {
    if (!error) return <p className="loading" role="status">Loading the draft…</p>
    return (
      <section className="hero">
        <h1>{error.code === 'NOT_FOUND' ? 'We can’t find that draft.' : 'The draft didn’t load.'}</h1>
        <p>{error.message}</p>
        <button className="btn" onClick={refresh}>Try again</button>
      </section>
    )
  }
  return (
    <>
      {error && <p className="offline" role="status">Connection lost. Trying again…</p>}
      <Page key={slug} state={state} refresh={refresh} />
    </>
  )
}
