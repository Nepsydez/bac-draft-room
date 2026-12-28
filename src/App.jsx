import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Crash from './components/Crash.jsx'
import DraftPage from './components/DraftPage.jsx'
import Header from './components/Header.jsx'
import Loading from './components/Loading.jsx'
import { ShirtParts } from './components/Shirt.jsx'
import Home from './pages/Home.jsx'
import Join from './pages/Join.jsx'
import NotFound from './pages/NotFound.jsx'
import OpenLink from './pages/OpenLink.jsx'
import Room from './pages/Room.jsx'

// Only the admin needs this page, so nobody else downloads it.
const Admin = lazy(() => import('./pages/Admin.jsx'))

export default function App() {
  return (
    <div className="wrap">
      <ShirtParts />
      <Header />
      <main>
        <Crash page={useLocation().pathname}>
          <Suspense fallback={<Loading>Loading…</Loading>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/d/:slug" element={<DraftPage page={Room} />} />
              <Route path="/d/:slug/join" element={<DraftPage page={Join} />} />
              <Route path="/d/:slug/admin" element={<DraftPage page={Admin} />} />
              <Route path="/c/:secret" element={<OpenLink kind="captain" />} />
              <Route path="/admin/:secret" element={<OpenLink kind="admin" />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Crash>
      </main>
    </div>
  )
}
