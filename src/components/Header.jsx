import { matchPath, useLocation } from 'react-router-dom'
import crest from '../../assets/crest.webp'
import { getSecrets } from '../lib/secrets.js'
import { setSound, useSound } from '../lib/sound.js'
import Go from './Go.jsx'
import Icon from './Icon.jsx'
import Scarf from './Scarf.jsx'

export default function Header() {
  // Inside a draft, the logo goes to that draft's room, so nobody loses their place.
  const { pathname } = useLocation()
  const { slug, '*': page } = matchPath('/d/:slug/*', pathname)?.params ?? {}
  const admin = slug && getSecrets(slug).admin
  const sound = useSound()
  return (
    <header className="header">
      {pathname !== '/' && <Scarf design="strip" height={14} className="bleed" />}
      <div className="header-row">
        <Go className="brand" to={slug ? `/d/${slug}` : '/'} aria-label="BAC Draft Room">
          <img className="crest" src={crest} alt="" width="49" height="56" />
          <span className="brand-name">BAC Draft Room</span>
        </Go>
        {admin && (
          <nav className="switch" aria-label="Pages">
            <Go to={`/d/${slug}`} aria-current={page === '' ? 'page' : undefined}>Room</Go>
            <Go to={`/d/${slug}/admin`} aria-current={page === 'admin' ? 'page' : undefined}>Admin</Go>
          </nav>
        )}
        {page === '' && (
          <button type="button" className="icon" aria-pressed={sound} aria-label={sound ? 'Turn off sound' : 'Turn on sound'} title={sound ? 'Turn off sound' : 'Turn on sound'} onClick={() => setSound(!sound)}>
            <Icon name={sound ? 'sound' : 'mute'} />
          </button>
        )}
      </div>
    </header>
  )
}
