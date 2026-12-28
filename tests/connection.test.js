import { afterEach, describe, expect, it, vi } from 'vitest'
import { keepDoing } from '../src/lib/useCountdown.js'

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules() })

describe('asking for an auto-pick', () => {
  it('waits, then repeats until it is told to stop', async () => {
    vi.useFakeTimers()
    const work = vi.fn(async () => {}), stop = keepDoing(work, 1000, 2000)
    await vi.advanceTimersByTimeAsync(999); expect(work).toHaveBeenCalledTimes(0)
    await vi.advanceTimersByTimeAsync(1); expect(work).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(4000); expect(work).toHaveBeenCalledTimes(3)
    stop()
    await vi.advanceTimersByTimeAsync(60000); expect(work).toHaveBeenCalledTimes(3)
  })
  // Once, every phone went on asking about picks that were already made, all evening.
  it('stops even if the draft moves on while it is asking', async () => {
    vi.useFakeTimers()
    let answer
    const work = vi.fn(() => new Promise((done) => (answer = done))), stop = keepDoing(work, 0, 2000)
    await vi.advanceTimersByTimeAsync(0); expect(work).toHaveBeenCalledTimes(1)
    stop()
    answer()
    await vi.advanceTimersByTimeAsync(60000); expect(work).toHaveBeenCalledTimes(1)
  })
})

describe('talking to the database', () => {
  const connect = async (fetch) => {
    vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:9')
    vi.stubEnv('VITE_SUPABASE_KEY', 'test')
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    return (await import('../src/lib/api.js')).call
  }
  const reply = (status, body) => async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

  it('gives up on a request that never comes back, in time for a second try', async () => {
    let limit
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => { limit = ms; return AbortSignal.abort(new DOMException('Too slow', 'TimeoutError')) })
    const call = await connect((_, { signal }) => new Promise((_, no) => (signal.aborted ? no(signal.reason) : signal.addEventListener('abort', () => no(signal.reason)))))
    await expect(call('make_pick', {})).rejects.toMatchObject({ code: 'UNKNOWN', message: expect.stringContaining('Check your connection') })
    expect(limit).toBeLessThan(7500) // half of a 15 second pick
  })
  it('passes on the reason when the database says no, and hides anything else', async () => {
    const no = await connect(reply(400, { code: 'P0001', message: 'It isn’t your turn.', hint: 'NOT_YOUR_TURN' }))
    await expect(no('make_pick', {})).rejects.toMatchObject({ code: 'NOT_YOUR_TURN', message: 'It isn’t your turn.' })
    vi.resetModules()
    const broken = await connect(reply(500, { code: 'XX000', message: 'relation "private.links" is broken' }))
    await expect(broken('make_pick', {})).rejects.toMatchObject({ code: 'UNKNOWN', message: expect.not.stringContaining('private') })
  })
})
