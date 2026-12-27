import { Link } from 'react-router-dom'
import logo from '../../assets/bac-logo.jpg'

export default function Header() {
  return (
    <header className="header">
      <Link className="brand" to="/">
        <img className="crest" src={logo} alt="" width="48" height="53" />
        <span>
          <span className="eyebrow">Baltimore Athletic Club</span>
          <span className="brand-name">BAC Draft Room</span>
        </span>
      </Link>
    </header>
  )
}
