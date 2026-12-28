import { useEffect, useRef, useState } from 'react'
import { knitted, loadFont, unravel } from '../lib/knit.js'

// A knitted scarf that fills its container. See src/lib/knit.js for the designs.
// Give "part" (1 to 0) to unravel it, and "label" when no nearby text says the same.
export default function Scarf({ design = 'team', text = '', side, colour, height, fringe = design === 'team', part, yarn, label, className = '' }) {
  const box = useRef(null), canvas = useRef(null), made = useRef(null), latest = useRef([part, yarn])
  const [size, setSize] = useState(0)
  const [fonts, setFonts] = useState(0)
  const clock = part !== undefined
  const words = text.toUpperCase()

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize(Math.floor(e.contentRect.width)))
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    let current = true
    if (words) loadFont(words).then(() => current && setFonts((n) => n + 1))
    return () => { current = false }
  }, [words])

  useEffect(() => {
    if (!size || (words && !fonts)) return
    return knitted(design, { width: size, height, text: words, side, colour, fringe }, ({ plan, canvas: whole }) => {
      made.current = { plan, whole }
      const [now, thread] = latest.current
      if (now !== undefined) return unravel(canvas.current, whole, plan, now, thread)
      canvas.current.width = whole.width
      canvas.current.height = whole.height
      canvas.current.getContext('2d').drawImage(whole, 0, 0)
    })
  }, [size, fonts, design, words, side, colour, height, fringe, clock])

  // As the clock runs, only the loose end is drawn again.
  useEffect(() => {
    latest.current = [part, yarn]
    if (clock && made.current) unravel(canvas.current, made.current.whole, made.current.plan, part, yarn)
  }, [clock, part, yarn])

  return (
    <div ref={box} className={`scarf ${design} ${className}`} style={height ? { height } : undefined}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <canvas ref={canvas} />
    </div>
  )
}
