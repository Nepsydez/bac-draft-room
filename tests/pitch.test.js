import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { shortName } from '../src/lib/draft.js'
import { kits } from '../src/lib/kits.js'
import { formation, lines, lineUp } from '../src/lib/pitch.js'
import { forecast } from '../src/lib/players.js'

const player = (id, position, position2 = null) => ({ id, name: `Player ${id}`, position, position2 })
const team = (size, captain, ...others) => ({ size, captain, picks: others.map((p, i) => ({ player: p, pickNo: i + 1 })) })
const ids = (line) => Object.fromEntries(lines.map((l) => [l, line[l].map((s) => s?.player.id ?? null)]))

describe('the line-up', () => {
  it('keeps a place for everyone still to come, starting with a keeper', () => {
    const { line, needs } = formation(team(5, player(1, 'Forward')))
    expect(ids(line)).toEqual({ Forward: [1], Midfield: [null, null], Defense: [null], GK: [null] })
    expect(needs).toEqual(['GK', 'Defense', 'Midfield'])
  })
  it('moves people to their second position to cover a gap', () => {
    const { line, needs } = formation(team(5, player(1, 'Forward'), player(2, 'Midfield', 'GK'), player(3, 'GK', 'Defense'), player(4, 'GK', 'Midfield')))
    expect(ids(line)).toMatchObject({ GK: [3], Midfield: [2, 4], Forward: [1] })
    expect(needs).toEqual(['Defense'])
  })
  it('leaves two keepers in goal when the squad is big enough for both', () => {
    const keepers = [player(1, 'GK', 'Defense'), player(2, 'GK', 'Forward')]
    expect(ids(formation(team(5, ...keepers)).line)).toMatchObject({ GK: [1], Forward: [2] })
    const others = [player(3, 'Defense'), player(4, 'Midfield'), player(5, 'Forward')]
    expect(ids(formation(team(12, ...keepers, ...others)).line).GK).toEqual([1, 2])
  })
  it('copes with the same position given twice', () => {
    expect(ids(formation(team(2, player(1, 'GK', 'GK'), player(2, 'GK', 'GK'))).line).GK).toEqual([1, 2])
  })
  it('has no gaps to point out once the squad is full', () => {
    expect(formation(team(2, player(1, 'Forward'), player(2, 'Forward'))).needs).toEqual([])
  })
  it('gives everyone a spot of their own, on the pitch, in any squad', () => {
    const every = ['Forward', 'Midfield', 'Defense', 'GK']
    for (let size = 2; size <= 20; size++) {
      for (let have = 1; have <= size; have++) {
        const people = Array.from({ length: have }, (_, i) => player(i, every[(i * 7 + size) % 4], every[(i * 5 + have) % 4]))
        const { places } = lineUp(formation(team(size, ...people)).line)
        expect(places).toHaveLength(size)
        expect(places.flatMap((p) => p.who?.player.id ?? []).sort((a, b) => a - b)).toEqual(people.map((p) => p.id))
        for (const { x, y } of places) expect(x > 0 && x < 100 && y > 13 && y < 97, `${size} ${have}: ${x} ${y}`).toBe(true)
        expect(new Set(places.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`)).size).toBe(size)
      }
    }
  })
})

describe('kits and names', () => {
  it('has a kit for every colour the database gives a new team', () => {
    const sql = readFileSync(new URL('../supabase/migrations/0002_functions.sql', import.meta.url), 'utf8')
    const colours = sql.match(/v_colours text\[] := array\[([^\]]+)\]/)[1].match(/#[0-9a-f]{6}/g)
    expect(colours).toHaveLength(10)
    expect(Object.keys(kits).sort()).toEqual([...colours].sort())
  })
  it('shortens a name, whatever it looks like', () => {
    expect(['Kofi Mensah', 'Pelé', '  Leo  de la Cruz ', 'Ana Élan', 'Zed 🐐'].map(shortName)).toEqual(['Kofi M.', 'Pelé', 'Leo C.', 'Ana É.', 'Zed 🐐.'])
  })
})

describe('what the admin is told before starting', () => {
  it('counts picks, reserves and empty places', () => {
    expect(forecast({ approved: 20, teams: 4, squadSize: 5 })).toEqual({ picks: 16, reserves: 0, short: 0 })
    expect(forecast({ approved: 25, teams: 4, squadSize: 5 })).toEqual({ picks: 16, reserves: 5, short: 0 })
    expect(forecast({ approved: 17, teams: 4, squadSize: 5 })).toEqual({ picks: 13, reserves: 0, short: 3 })
    expect(forecast({ approved: 0, teams: 4, squadSize: 5 })).toMatchObject({ picks: 0, reserves: 0 })
  })
})
