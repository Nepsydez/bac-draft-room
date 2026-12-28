import { Link, matchPath, useLocation } from 'react-router-dom'
import logo from '../../assets/bac-logo.jpg'

export default function Header() {
  // Inside a draft, the logo goes to that draft's room, so nobody loses their place.
  const { pathname } = useLocation()
  const slug = matchPath('/d/:slug/*', pathname)?.params.slug
  return (
    <header className="header">
      <Link className="brand" to={slug ? `/d/${slug}` : '/'}>
        <img className="crest" src={logo} alt="" width="48" height="53" />
        <span>
          <span className="eyebrow">Baltimore Athletic Club</span>
          <span className="brand-name">BAC Draft Room</span>
        </span>
      </Link>
    </header>
  )
}
