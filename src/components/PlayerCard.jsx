import { useEffect, useRef } from 'react'
import { positionText } from '../lib/players.js'
import Icon from './Icon.jsx'
import Shirt from './Shirt.jsx'
import { Skill } from './ui.jsx'

// A closer look at one player, just above your thumb. "colour" dresses them in a team's
// kit. The buttons come in as children.
export default function PlayerCard({ player, colour, number, note, onClose, focus, children }) {
  const card = useRef(null)
  // Opened with a keyboard, it moves you to its first button, and back to where you were when it closes.
  useEffect(() => {
    if (!focus) return
    const here = card.current, before = document.activeElement
    here.querySelector('.player-actions button:not(:disabled)')?.focus()
    return () => {
      const now = document.activeElement
      if (now === document.body || here.contains(now)) before.focus({ preventScroll: true })
    }
  }, [focus, player.id])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <section ref={card} className="player-card" aria-label={player.name}>
      <Shirt key={`${player.id}${colour}`} name={player.name} number={number} colour={colour} />
      <div className="player-text">
        {note && <p className="note">{note}</p>}
        <strong>{player.name}</strong>
        {player.nickname && <em>“{player.nickname}”</em>}
        <p className="facts">{positionText(player)}{player.skill && <Skill level={player.skill} />}</p>
        {player.funFact && <p className="fun-fact">{player.funFact}</p>}
      </div>
      <button type="button" className="icon close" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      <div className="player-actions">{children}</div>
    </section>
  )
}
