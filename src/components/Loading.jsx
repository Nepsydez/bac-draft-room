import Shirt from './Shirt.jsx'

export default function Loading({ children }) {
  return <p className="loading" role="status"><Shirt number="?" />{children}</p>
}
