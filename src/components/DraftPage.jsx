import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { forgetDraft, rememberDraft } from '../lib/myDrafts.js'
import { useDraft } from '../lib/useDraft.js'
import Loading from './Loading.jsx'

// Loads a draft and passes it to a page, handling "loading" and "no such draft".
export default function DraftPage({ page: Page }) {
  const { slug } = useParams()
  const { state, error, refresh } = useDraft(slug)
  const name = state?.draft.name
  const gone = error?.code === 'NOT_FOUND'
  useEffect(() => {
    if (gone) forgetDraft(slug)
    else if (name) rememberDraft(slug, name)
  }, [slug, name, gone])
  if (!state) {
    if (!error) return <Loading>Loading the draft…</Loading>
    return (
      <section className="hero">
        <h1>{gone ? 'We can’t find that draft.' : 'The draft didn’t load.'}</h1>
        <p>{error.message}</p>
        <button type="button" className="btn" onClick={refresh}>Try again</button>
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
