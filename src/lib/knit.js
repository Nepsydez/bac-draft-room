// Knits the club's scarves on a canvas, one stitch at a time.
// A "chart" is what a knitter calls the plan: chart(x, y) says which colour each stitch is.
import { inkOn } from './draft.js'

export const GOLD = '#ffb81c', CRIMSON = '#dc143c', BLUE = '#003893', WHITE = '#ffffff', BLACK = '#141414'

const mod = (n, m) => ((n % m) + m) % m

// The two halves of the Maryland flag. Both also appear on the club crest.
// Calvert: upright bars that swap colours each time a diagonal crosses them.
const calvert = (h, a, b) => (x, y) => {
  const bar = Math.max(2, Math.round(h / 3.6)), run = bar * 2.4
  return mod(Math.floor(x / bar) + Math.floor((y - x * 0.75) / run), 2) ? a : b
}
// Crossland: red and white quarters behind a cross with round ends, colours swapped.
const crossland = (h, a, b) => (x, y) => {
  const n = h % 2 ? h - 1 : h, half = n / 2
  const u = mod(x, n) - half + 0.5, v = Math.min(y, n - 1) - half + 0.5
  const [near, far] = [Math.abs(u), Math.abs(v)].sort((p, q) => p - q)
  const arm = near < 1 && far < half - 0.6, knob = near < half * 0.42 && far > half * 0.42 && far < half * 0.76
  return (u * v > 0) !== (arm || knob) ? a : b
}

// Dhaka, the woven cloth of the topi: stepped diamonds, nested and mirrored.
const dhaka = (h, base, a, b, c) => (x, y) => {
  const dy = Math.abs(y - (h - 1) / 2), half = (h - 1) / 2
  const step = (shift) => Math.abs(mod(x + shift, h) - half) + dy
  const s = step(0) / half
  if (s < 0.22) return c
  if (s < 0.45) return base
  if (s < 0.72) return a
  if (s < 0.92) return base
  return step(half) / half < 0.4 ? b : s < 1.12 ? b : base
}

// Baltimore rowhouses at night: flat cornices, lit windows, marble steps.
const HOUSES = [
  { w: 13, up: 20, wall: CRIMSON, trim: WHITE, door: BLACK },
  { w: 12, up: 17, wall: GOLD, trim: WHITE, door: CRIMSON },
  { w: 13, up: 19, wall: WHITE, trim: GOLD, door: BLUE },
  { w: 12, up: 16, wall: BLUE, trim: GOLD, door: WHITE },
  { w: 14, up: 21, wall: GOLD, trim: BLACK, door: BLUE },
  { w: 12, up: 18, wall: CRIMSON, trim: GOLD, door: WHITE },
]
const BLOCK = HOUSES.reduce((n, h) => n + h.w, 0)
const rowhouses = (sky) => (x, up) => { // "up" counts from the street
  let at = mod(x, BLOCK)
  const house = HOUSES.find((h) => at < h.w || ((at -= h.w), false))
  const { w, wall, trim, door } = house
  if (up > house.up) return sky
  if (up >= house.up - 1) return trim
  if (at === w - 1) return BLACK
  const steps = at >= 1 && at <= 5
  if (up < 2 && steps && (up === 0 || at < 5)) return WHITE
  if (at >= 2 && at <= 4 && up >= 2 && up <= 7) return door
  const lit = wall === GOLD ? BLACK : GOLD
  const pane = (from) => at >= from && at < from + 2
  if (up >= 4 && up <= 7 && (pane(7) || (w > 13 && pane(10)))) return lit
  if (up >= 10 && up <= 13 && (pane(2) || pane(5) || pane(8))) return lit
  return wall
}

// The Himalaya, with Machhapuchhre's fishtail in the middle, behind two pagodas.
const PEAKS = [[-0.02, 13], [0.1, 18], [0.19, 11], [0.3, 19], [0.38, 14], [0.475, 25], [0.5, 22], [0.525, 24], [0.63, 13], [0.75, 21], [0.84, 13], [0.93, 18], [1.02, 11]]
const himalaya = (sky, cols) => (x, up) => {
  const at = x / cols
  const i = PEAKS.findIndex(([p]) => p > at)
  const [[x0, y0], [x1, y1]] = [PEAKS[i - 1], PEAKS[i]]
  const ridge = y0 + ((y1 - y0) * (at - x0)) / (x1 - x0)
  for (const centre of [Math.round(cols * 0.2), Math.round(cols * 0.8)]) {
    const d = Math.abs(x - centre)
    if (up < 2 && d < 10) return GOLD // plinth
    if (up < 6 && d < 5) return d < 2 && up < 5 ? BLACK : CRIMSON
    for (const [base, wide] of [[6, 9], [10, 6], [14, 4]]) {
      if (up >= base && up < base + 3 && d <= wide - (up - base) * 1.5) return up === base ? GOLD : BLACK
      if (up === base + 3 && d < wide - 4) return CRIMSON
    }
    if (up >= 17 && up < 20 && d === 0) return GOLD
  }
  if (up > ridge) return sky
  const falling = y1 < y0
  const snow = up > ridge * 0.55 + (mod(x * 3 + (falling ? 1 : 0), 5) - 2)
  return falling ? (snow ? '#c9d6f2' : '#002a70') : snow ? WHITE : BLUE
}

const FONT = 'Anek, sans-serif'
export const loadFont = (text) => document.fonts.load('800 20px Anek', text).catch(() => {})

// Lettering: draws the words tiny, then keeps the stitches they cover. Letters go down
// one by one with a gap between them, so they don't run together. Scripts with joined
// letters are drawn whole, in case a captain names a team that way.
let pad = null
function lettering(text, size, stretch, gap = 1) {
  pad ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const font = `800 ${stretch} ${size}px ${FONT}`
  pad.font = font
  const pieces = /[\u0900-\u097f]/.test(text) ? [text] : [...text]
  const widths = pieces.map((p) => Math.round(pad.measureText(p).width) + (pieces.length > 1 ? gap : 0))
  const m = pad.measureText(text)
  const w = widths.reduce((a, b) => a + b, 0) + 2
  // At least one stitch high, since a name can be made of characters nobody can see.
  const up = Math.ceil(m.actualBoundingBoxAscent), h = Math.max(1, up + Math.ceil(m.actualBoundingBoxDescent))
  return {
    w, h,
    draw() {
      pad.canvas.width = w
      pad.canvas.height = h
      pad.font = font
      pieces.reduce((x, p, i) => { pad.fillText(p, x, up); return x + widths[i] }, 1)
      const { data } = pad.getImageData(0, 0, w, h)
      return (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 125
    },
  }
}
// The biggest lettering that fits, trying wide letters before narrow ones.
function fitLettering(text, maxW, maxH, smallest, stretches = ['expanded', 'normal', 'condensed']) {
  for (const stretch of stretches) {
    // Measured once at a big size, to skip the sizes that are sure to be too big.
    const { w, h } = lettering(text, 100, stretch)
    const most = Math.min(maxH * 1.6, (100 * maxH) / Math.max(1, h - 2), (100 * maxW) / Math.max(1, w - 2 * text.length))
    for (let size = Math.round(most); size >= smallest; size--) {
      const l = lettering(text, size, stretch)
      if (l.h <= maxH && l.w <= maxW) return l
    }
  }
  return null
}

// Each design returns { cols, rows, gauge, chart }. Gauge is the size of a stitch in pixels.
export const designs = {
  // The half-and-half scarf: "baltimore" and "nepal" are its two sides.
  half({ width, side, text }) {
    const cols = 114, rows = 60, gauge = width / cols
    const home = side === 'baltimore'
    const ground = home ? BLACK : CRIMSON
    const l = fitLettering(text, cols - 12, 17, 8, home ? ['condensed'] : ['expanded'])
    const at = l?.draw(), left = Math.floor((cols - (l?.w ?? 0)) / 2), top = 13 + Math.floor((25 - (l?.h ?? 0)) / 2)
    const maryland = calvert(12, GOLD, BLACK), cross = crossland(12, WHITE, CRIMSON), cloth = dhaka(11, CRIMSON, WHITE, BLUE, GOLD)
    const scene = home ? rowhouses(ground) : himalaya(ground, cols)
    return {
      cols, rows, gauge,
      chart(x, y) {
        if (y < 12) return home ? (mod(x - 21, 57) < 12 ? cross(mod(x - 21, 57), y) : maryland(x, y)) : cloth(x + 4, y)
        if (y === 12) return home ? GOLD : BLUE
        if (at?.(x - left, y - top)) return home ? GOLD : WHITE
        const up = rows - 1 - y
        return up < 28 ? scene(x, up) : ground
      },
    }
  },
  // A plain strip of the same pattern, for the top of every page.
  strip({ width, height }) {
    const rows = 10, gauge = height / rows, cols = Math.ceil(width / gauge), middle = Math.floor(cols / 2)
    const maryland = calvert(rows, GOLD, BLACK), cross = crossland(rows, WHITE, CRIMSON), cloth = dhaka(rows - 1, CRIMSON, WHITE, BLUE, GOLD)
    return { cols, rows, gauge, chart: (x, y) => (x >= middle ? cloth(x - middle, y) : mod(middle - 1 - x, 50) < 10 ? cross(mod(middle - 1 - x, 50), y) : maryland(x, y)) }
  },
  // A team's own scarf: Dhaka on one end, Maryland on the other, its name between.
  team({ width, height, text, colour, fringe }) {
    const ink = inkOn(colour) === WHITE ? WHITE : BLACK
    const other = ink === WHITE ? GOLD : WHITE
    // Longer names get finer wool: more stitches in the same space.
    for (let gauge = Math.min(4, height / 16); ; gauge *= 0.9) {
      const finest = gauge < 1.3
      const rows = Math.round(height / gauge), cols = Math.floor(width / gauge), ends = fringe ? 4 : 0
      const room = cols - 2 * ends - (finest ? 8 : 26)
      let l = fitLettering(text, room, rows - 7, finest ? 9 : 17, finest ? ['condensed'] : ['expanded', 'normal'])
      if (!l && !finest) continue
      // Still too long for the finest wool: shorten it rather than leave it off.
      for (let cut = text.length - 1; !l && cut > 0; cut--) l = fitLettering(`${text.slice(0, cut).trim()}…`, room, rows - 7, 9, ['condensed'])
      const at = l?.draw(), left = Math.floor((cols - (l?.w ?? 0)) / 2), top = Math.floor((rows - (l?.h ?? 0)) / 2)
      const edge = Math.max(ends, left - 3), inner = rows - 4
      const cloth = dhaka(inner, colour, ink, other, other), maryland = calvert(inner, ink, colour)
      return {
        cols, rows, gauge, ends,
        chart(x, y) {
          if (y === 1 || y === rows - 2) return ink
          if (y === 0 || y === rows - 1) return colour
          if (edge - ends > 5) { // otherwise there's only room for the name
            if (x < edge) return x === edge - 1 ? ink : cloth(edge - 2 - x, y - 2)
            if (x >= cols - edge) return x === cols - edge ? ink : maryland(x, y - 2)
          }
          return at?.(x - left, y - top) ? ink : colour
        },
      }
    }
  },
  // The pick clock. Its colours are swapped so it stands out on the team's own colour.
  clock({ width, height, colour }) {
    const ink = inkOn(colour) === WHITE ? WHITE : BLACK
    const rows = 9, gauge = height / rows, cols = Math.floor(width / gauge)
    const cloth = dhaka(rows, ink, colour, ink === WHITE ? BLACK : WHITE, GOLD), maryland = calvert(rows, ink, colour)
    return { cols, rows, gauge, ends: 0, chart: (x, y) => (mod(x, 72) < 36 ? cloth(x, y) : maryland(x, y)) }
  },
}

const darker = (hex, by) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by)).join(' ')})`
const chance = (x, y) => mod(Math.sin(x * 127.1 + y * 311.7) * 43758.5453, 1) // the same every time, so nothing flickers

// Some stitches are a little lighter or darker, like real yarn. Worked out once, then repeated.
const ACROSS = 97, DOWN = 61
const shades = Uint8Array.from({ length: ACROSS * DOWN }, (_, i) => {
  const x = i % ACROSS, y = Math.floor(i / ACROSS)
  return (chance(x, y) < 0.22) + 2 * (chance(y, x) < 0.14)
})

// One stitch: a small V, as in real knitting.
function stitch(colour, shade, g, sharp) {
  const canvas = document.createElement('canvas'), size = 2 * sharp // drawn double size, to stay crisp
  canvas.width = Math.ceil(g * size)
  canvas.height = Math.ceil(g * 1.3 * size)
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width, canvas.height / 1.3)
  for (const [from, to] of [[0.04, 0.48], [0.96, 0.52]]) {
    ctx.moveTo(from, 0)
    ctx.lineTo(to, 0.42)
    ctx.lineTo(to, 1.28)
    ctx.lineTo(from, 0.86)
    ctx.closePath()
  }
  for (const style of [colour, shade & 1 && '#0000001c', shade & 2 && (colour === BLACK ? '#ffffff0a' : '#ffffff1c')]) {
    if (!style) continue
    ctx.fillStyle = style
    ctx.fill()
  }
  return canvas
}

// Draws a design. Each kind of stitch is drawn once and then stamped, which is many times
// faster than drawing thousands of them.
export function knit(canvas, { cols, rows, gauge: g, ends = 0, chart }) {
  const sharp = Math.min(3, window.devicePixelRatio || 1)
  canvas.width = Math.round(cols * g * sharp)
  canvas.height = Math.round(rows * g * sharp)
  const ctx = canvas.getContext('2d')
  ctx.scale(sharp, sharp)
  const stamps = {}
  const stamp = (colour, shade) => ((stamps[colour] ??= [])[shade] ??= stitch(colour, shade, g, sharp))
  ctx.save()
  ctx.beginPath()
  ctx.rect(ends * g, 0, (cols - 2 * ends) * g, rows * g)
  ctx.clip()
  for (let y = 0; y < rows; y++) {
    const row = Array.from({ length: cols - 2 * ends }, (_, i) => chart(i + ends, y))
    // The dark gaps between stitches, in one go for each run of a colour.
    for (let from = 0, i = 1; i <= row.length; i++) {
      if (row[i] === row[from]) continue
      ctx.fillStyle = darker(row[from], 0.62)
      ctx.fillRect((from + ends) * g, y * g, (i - from) * g + 0.6, g + 0.6)
      from = i
    }
    row.forEach((colour, i) => {
      const x = i + ends
      ctx.drawImage(stamp(colour, shades[(y % DOWN) * ACROSS + (x % ACROSS)]), x * g, (y - 0.25) * g, g, g * 1.3)
    })
  }
  ctx.restore()
  if (ends) for (const edge of [ends, cols - ends]) fringe(ctx, edge * g, (y) => chart(edge === ends ? ends : edge - 1, y), rows, g, edge === ends ? -1 : 1, ends)
}

// Scarves that were already knitted, so showing the same one again costs nothing.
const finished = new Map()
// New ones are knitted one per frame, so a page full of them doesn't freeze a slow phone.
const waiting = new Set()
let busy = false
function knitNext() {
  const [job] = waiting
  busy = Boolean(job)
  if (!job) return
  waiting.delete(job)
  requestAnimationFrame(knitNext) // first, so one that fails can't hold up the rest
  job()
}
// Hands the finished scarf to "show", straight away if it can. Returns a way to call it off.
export function knitted(design, options, show) {
  const key = JSON.stringify([design, options, window.devicePixelRatio])
  const job = () => {
    if (!finished.has(key)) {
      const plan = designs[design](options), canvas = document.createElement('canvas')
      knit(canvas, plan)
      if (finished.size >= 40) finished.delete(finished.keys().next().value) // the oldest
      finished.set(key, { plan, canvas })
    }
    show(finished.get(key))
  }
  if (finished.has(key)) job()
  else {
    waiting.add(job)
    if (!busy) knitNext()
  }
  return () => waiting.delete(job)
}

// Loose threads at the end of a scarf, gathered in twos.
function fringe(ctx, x, colourAt, rows, g, dir, length) {
  ctx.lineWidth = g * 0.62
  ctx.lineCap = 'round'
  for (let y = 0; y < rows; y++) {
    const pull = (y % 2 ? -0.28 : 0.28) * g
    const long = (length - 0.7 - chance(y, 7) * 1.1) * g
    ctx.strokeStyle = colourAt(y)
    ctx.beginPath()
    ctx.moveTo(x - dir, (y + 0.5) * g)
    ctx.quadraticCurveTo(x + dir * long * 0.4, (y + 0.5) * g + pull, x + dir * long, (y + 0.5) * g + pull * 0.6)
    ctx.stroke()
  }
}

// Unravels a finished scarf: keeps the first part and leaves crinkled yarn behind.
export function unravel(canvas, whole, { cols, rows, gauge: g, chart }, part, yarn) {
  const sharp = whole.width / (cols * g)
  if (canvas.width !== whole.width || canvas.height !== whole.height) {
    canvas.width = whole.width
    canvas.height = whole.height
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const left = Math.round(cols * part), end = Math.round(left * g * sharp)
  if (end) ctx.drawImage(whole, 0, 0, end, whole.height, 0, 0, end, whole.height)
  if (left >= cols) return
  ctx.scale(sharp, sharp)
  ctx.strokeStyle = yarn
  ctx.lineWidth = Math.max(1.4, g * 0.5)
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const mid = (rows * g) / 2
  for (let x = Math.max(0, left * g - 1); x <= cols * g; x += 1.5) {
    ctx.lineTo(x, mid + Math.sin(x / (g * 1.15)) * rows * g * (0.2 + 0.1 * Math.sin(x / (g * 9))))
  }
  ctx.stroke()
  if (left) fringe(ctx, left * g, (y) => chart(left - 1, y), rows, g, 1, 2.6)
}
