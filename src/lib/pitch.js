// The indoor pitch: where everything is drawn, and who stands where.
//
// It's an arena seen from behind our own goal, so the far end looks smaller. Spots are
// given as "across" (-1 to 1) and "up" (0 at our goal line, 1 at theirs) and come back
// as percentages of the box the pitch is drawn in.
const FAR = 0.7 // the size of the far goal line next to ours
const TOP = 13, BOTTOM = 97, WIDE = 49

export function spot(across, up) {
  const near = 1 / (1 + up * (1 / FAR - 1))
  return { x: 50 + across * WIDE * near, y: BOTTOM - ((BOTTOM - TOP) * (1 - near)) / (1 - FAR), near }
}
// The other way round: how far up the pitch something is, from its height in the box.
const upAt = (y) => (1 / (1 - ((BOTTOM - y) * (1 - FAR)) / (BOTTOM - TOP)) - 1) / (1 / FAR - 1)

// The markings, measured in metres and then turned into outlines to draw.
const HALF = 10, LENGTH = 23, CORNER = 6
const metres = ([x, y]) => [x / HALF, y / LENGTH]
const arc = (x, y, r, from, to, steps = 12) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180
  return [x + r * Math.cos(a), y + r * Math.sin(a)]
})
const point = (p, lift = 0) => {
  const { x, y, near } = spot(...metres(p))
  return `${x.toFixed(2)} ${(y - lift * near).toFixed(2)}`
}
const draw = (points, { close, lift } = {}) => `M${points.map((p) => point(p, lift)).join('L')}${close ? 'Z' : ''}`

const inner = HALF - CORNER
const nearLeft = arc(-inner, CORNER, CORNER, 270, 180), farLeft = arc(-inner, LENGTH - CORNER, CORNER, 180, 90)
const farRight = arc(inner, LENGTH - CORNER, CORNER, 90, 0), nearRight = arc(inner, CORNER, CORNER, 0, -90)
const far = [...farLeft, ...farRight] // the end we're looking at
// The boards run round the far end and sink away beside us, so they never hide the players.
const near = (i) => Math.min(1, i / 5)
const sides = [
  ...[0, 1, 2, 3, 4].map((i) => ({ p: [-HALF, CORNER + i * 2.2], rise: near(i) })), ...far.map((p) => ({ p, rise: 1 })),
  ...[4, 3, 2, 1, 0].map((i) => ({ p: [HALF, CORNER + i * 2.2], rise: near(i) })),
]
const along = (lift) => sides.map(({ p, rise }) => point(p, lift * rise))
const wall = (low, high) => `M${along(low).join('L')}L${along(high).reverse().join('L')}Z`

const BANDS = 8, GOAL = 2.5
export const markings = {
  turf: draw([...nearLeft, ...far, ...nearRight], { close: true }),
  boards: wall(0, 8.5),
  kickplate: wall(0, 2.2),
  rail: `M${along(8.5).join('L')}`,
  // Every other band is mown the other way.
  mown: Array.from({ length: BANDS / 2 }, (_, i) => {
    const [from, to] = [(2 * i * LENGTH) / BANDS, ((2 * i + 1) * LENGTH) / BANDS]
    return draw([[-HALF, from], [-HALF, to], [HALF, to], [HALF, from]], { close: true })
  }).join(''),
  lines: [
    draw([[-HALF, LENGTH / 2], [HALF, LENGTH / 2]]),
    draw(arc(0, LENGTH / 2, 3, 0, 360, 36), { close: true }),
    draw([[-5.4, 0], ...arc(0, 0, 5.4, 180, 0, 20), [5.4, 0]]),
    draw([[-5.4, LENGTH], ...arc(0, LENGTH, 5.4, 180, 360, 20), [5.4, LENGTH]]),
  ].join(''),
  spots: [[0, LENGTH / 2], [0, 6.6], [0, LENGTH - 6.6]].map((p) => spot(...metres(p))),
  goal: `M${point([-GOAL, LENGTH])}L${point([-GOAL, LENGTH], 7)}L${point([GOAL, LENGTH], 7)}L${point([GOAL, LENGTH])}`,
  net: [
    ...[-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((x) => `M${point([x * GOAL, LENGTH])}L${point([x * GOAL, LENGTH], 7)}`),
    ...[1.75, 3.5, 5.25].map((lift) => `M${point([-GOAL, LENGTH], lift)}L${point([GOAL, LENGTH], lift)}`),
  ].join(''),
}

// Attack at the top, like every line-up graphic.
export const lines = ['Forward', 'Midfield', 'Defense', 'GK']

// How many of a full squad you'd expect in each line.
function shape(size) {
  const keepers = size >= 12 ? 2 : 1, rest = Math.max(0, size - keepers)
  const forwards = Math.round(rest * 0.27), defenders = Math.round(rest * 0.35)
  return { GK: keepers, Defense: defenders, Forward: forwards, Midfield: rest - forwards - defenders }
}

// Turns a squad into a line-up. Everyone starts in their main position. Then people who
// can also play elsewhere cover the gaps, goal first. Places still to be filled are null.
export function formation({ captain, picks, size }) {
  const line = Object.fromEntries(lines.map((l) => [l, []])), want = shape(size)
  const squad = [...(captain ? [{ player: captain, captain: true }] : []), ...picks.map(({ player, pickNo }) => ({ player, pickNo }))]
  for (const s of squad) if (s.player) line[s.player.position].push(s)

  const move = (s, from, to) => { line[from] = line[from].filter((x) => x !== s); line[to].push(s) }
  while (line.GK.length > want.GK) {
    const spare = line.GK.findLast((s) => s.player.position2 && s.player.position2 !== 'GK')
    if (!spare) break
    move(spare, 'GK', spare.player.position2)
  }
  for (const gap of ['GK', 'Defense', 'Midfield', 'Forward']) {
    if (line[gap].length) continue
    const from = lines.filter((l) => l !== gap && line[l].length > (gap === 'GK' ? 0 : 1)).sort((a, b) => line[b].length - line[a].length)
    for (const l of from) {
      const cover = line[l].findLast((s) => s.player.position2 === gap)
      if (cover) { move(cover, l, gap); break }
    }
  }

  const short = (l) => (want[l] - line[l].length) / Math.max(1, want[l])
  const needs = ['GK', 'Defense', 'Midfield', 'Forward'].filter((l) => want[l] && !line[l].length)
  for (let open = size - squad.length; open > 0; open--) {
    line[['GK', 'Midfield', 'Defense', 'Forward'].reduce((a, b) => (short(b) > short(a) ? b : a))].push(null)
  }
  return { line, needs: size > squad.length ? needs : [] }
}

// Rows of people stand from 25% to 87% of the way down the box, the same distance apart.
// --wide in pitch.css makes the shirts just big enough to fit between them.
const rowUp = (row, rows) => upAt(25 + (62 * row) / (rows - 1))
// The middle of one of the four parts you can tap when you sign up. They're a little closer
// together, so one big shirt stays on the grass in all of them.
export const partSpot = (part) => spot(0, upAt(30 + (52 * part) / 3))

// Where each person stands. A crowded line becomes two rows, and rows are the same
// distance apart on screen, so names never run into each other.
export function lineUp(line, widest = 4) {
  const rows = lines.flatMap((l) => {
    const count = Math.max(1, Math.ceil(line[l].length / widest)), each = Math.ceil(line[l].length / count)
    return Array.from({ length: count }, (_, i) => ({ line: l, people: line[l].slice(i * each, (i + 1) * each) }))
  })
  const most = Math.max(1, ...rows.map((r) => r.people.length))
  return {
    rows: rows.length, most,
    places: rows.flatMap(({ line: l, people }, r) => {
      const up = rowUp(r, rows.length)
      return people.map((who, i) => {
        const across = people.length === 1 ? 0 : (i / (people.length - 1) - 0.5) * 2 * [0, 0, 0.4, 0.64, 0.74, 0.8][Math.min(5, people.length)]
        // Up front, the outside players stand a little deeper, clear of the round corners.
        const deeper = Math.abs(across) * 0.08 * (1 - r / (rows.length - 1))
        return { who, line: l, key: who?.player.id ?? `${l}-${r}-${i}`, crowded: people.length > 3, ...spot(across, up - deeper) }
      })
    }),
  }
}
