// Ten teams, ten kits. Each team colour has its own pattern, so teams are easy to tell
// apart even for people who don't see every colour. Drawn on a 128 by 128 shirt.
const bars = (from, step, make) => Array.from({ length: Math.ceil((128 - from) / step) }, (_, i) => make(from + i * step)).join('')
const patterns = {
  sash: 'M22 6L52 4L112 104V130H84Z',
  stripes: bars(26, 19, (x) => `M${x} 0h9.500v130h-9.500Z`),
  hoops: bars(24, 24, (y) => `M0 ${y}Q64 ${y + 8} 128 ${y}v12Q64 ${y + 20} 0 ${y + 12}Z`),
  // Upright bars that step down on a diagonal: the Calvert half of Maryland's flag.
  calvert: bars(26, 19, (x) => bars(-60, 44, (y) => { const at = y + (x - 26) * 1.15; return `M${x} ${at}L${x + 9.5} ${at + 11}v22L${x} ${at + 22}ZM${x + 9.5} ${at + 33}L${x + 19} ${at + 44}v22L${x + 9.5} ${at + 55}Z` })),
  chevrons: bars(16, 26, (y) => `M0 ${y}L64 ${y + 26}L128 ${y}v12L64 ${y + 38}L0 ${y + 12}Z`),
  halves: 'M64 0H130V130H64Z',
  pins: bars(27.5, 8, (x) => `M${x} 0h2v130h-2Z`),
  diamonds: bars(20, 24, (x) => bars(8, 24, (y) => `M${x + 12} ${y}l9 12l-9 12l-9 -12Z`)),
  band: 'M0 40Q64 50 128 40V66Q64 76 0 66Z',
  checks: bars(26, 38, (x) => bars(0, 38, (y) => `M${x} ${y}h19v19h-19ZM${x + 19} ${y + 19}h19v19h-19Z`)),
}

export const kits = {
  '#d6333a': { name: 'Red', pattern: patterns.sash },
  '#3b82f6': { name: 'Blue', pattern: patterns.stripes },
  '#22a06b': { name: 'Green', pattern: patterns.hoops },
  '#e0a526': { name: 'Gold', pattern: patterns.calvert },
  '#8b5cf6': { name: 'Purple', pattern: patterns.chevrons },
  '#ea6a1f': { name: 'Orange', pattern: patterns.halves },
  '#0ea5b7': { name: 'Teal', pattern: patterns.pins },
  '#d6478f': { name: 'Pink', pattern: patterns.diamonds },
  '#7a8b2f': { name: 'Olive', pattern: patterns.band },
  '#64748b': { name: 'Grey', pattern: patterns.checks },
}
