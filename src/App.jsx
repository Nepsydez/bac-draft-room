import { Route, Routes } from 'react-router-dom'
import DraftPage from './components/DraftPage.jsx'
import Header from './components/Header.jsx'
import Admin from './pages/Admin.jsx'
import Home from './pages/Home.jsx'
import Join from './pages/Join.jsx'
import NotFound from './pages/NotFound.jsx'
import OpenLink from './pages/OpenLink.jsx'
import Room from './pages/Room.jsx'

export default function App() {
  return (
    <div className="wrap">
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/d/:slug" element={<DraftPage page={Room} />} />
          <Route path="/d/:slug/join" element={<DraftPage page={Join} />} />
          <Route path="/d/:slug/admin" element={<DraftPage page={Admin} />} />
          <Route path="/c/:secret" element={<OpenLink kind="captain" />} />
          <Route path="/admin/:secret" element={<OpenLink kind="admin" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}
