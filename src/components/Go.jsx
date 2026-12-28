import { Link, useNavigate } from 'react-router-dom'
import { swap } from '../lib/motion.js'

// Moves to another page of the app with a cross-fade.
export function useGo() {
  const navigate = useNavigate()
  return (to, options) => swap(() => { navigate(to, options); window.scrollTo(0, 0) })
}

// A link that does the same. Opening it in a new tab still works as usual.
export default function Go({ to, ...props }) {
  const go = useGo()
  const onClick = (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    go(to)
  }
  return <Link to={to} onClick={onClick} {...props} />
}
