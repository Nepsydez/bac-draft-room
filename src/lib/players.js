export const positions = [
  ['Forward', 'Forward'],
  ['Midfield', 'Midfield'],
  ['Defense', 'Defense'],
  ['GK', 'Goalkeeper'],
]
export const shortPosition = { Forward: 'FWD', Midfield: 'MID', Defense: 'DEF', GK: 'GK' }
export const skills = [
  ['casual', 'Casual'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
]
export const skillHints = {
  casual: 'I’m here for the fun.',
  intermediate: 'I play most weeks.',
  advanced: 'I’ve played at a high level.',
}

const labels = Object.fromEntries([...positions, ...skills])
export const label = (value) => labels[value] ?? value
export const positionText = (p) => [p.position, p.position2].filter(Boolean).map(label).join(' / ')

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// How a draft will work out with the current signups and format.
export function forecast({ approved, teams, squadSize }) {
  const pool = Math.max(0, approved - teams)
  const picks = Math.min(pool, teams * (squadSize - 1))
  return { picks, reserves: pool - picks, short: teams * squadSize - teams - picks }
}
