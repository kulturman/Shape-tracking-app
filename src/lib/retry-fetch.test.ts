import { describe, it, expect, vi } from 'vitest'
import { createRetryFetch } from './retry-fetch'

const ok = () => new Response('{}', { status: 200 })
const status = (code: number) => new Response('', { status: code })
const noSleep = () => Promise.resolve()

function setup(responses: Array<Response | Error | DOMException>) {
  const baseFetch = vi.fn(async () => {
    const next = responses.shift()!
    // DOMException is not an `instanceof Error` in jsdom, so test for Response.
    if (!(next instanceof Response)) throw next
    return next
  }) as unknown as typeof fetch
  const sleep = vi.fn(noSleep)
  const f = createRetryFetch({ baseFetch, sleep, delays: [1, 2, 3] })
  return { f, baseFetch, sleep }
}

describe('createRetryFetch', () => {
  it('retries a GET after a network error and returns the later success', async () => {
    const { f, baseFetch } = setup([new TypeError('Failed to fetch'), ok()])
    const res = await f('https://x/rest/v1/a', { method: 'GET' })
    expect(res.status).toBe(200)
    expect(baseFetch).toHaveBeenCalledTimes(2)
  })

  it('retries on gateway errors (503) and then succeeds', async () => {
    const { f, baseFetch } = setup([status(503), status(502), ok()])
    const res = await f('https://x/rest/v1/a')
    expect(res.status).toBe(200)
    expect(baseFetch).toHaveBeenCalledTimes(3)
  })

  it('does not retry client errors such as 401 or 409', async () => {
    const { f, baseFetch } = setup([status(401)])
    const res = await f('https://x/rest/v1/a')
    expect(res.status).toBe(401)
    expect(baseFetch).toHaveBeenCalledTimes(1)
  })

  it('gives up after the configured retries and throws the network error', async () => {
    const err = new TypeError('Failed to fetch')
    const { f, baseFetch } = setup([err, err, err, err])
    await expect(f('https://x/rest/v1/a')).rejects.toBe(err)
    expect(baseFetch).toHaveBeenCalledTimes(4) // 1 try + 3 retries
  })

  it('returns the last 5xx response once retries are exhausted', async () => {
    const { f, baseFetch } = setup([status(503), status(503), status(503), status(503)])
    const res = await f('https://x/rest/v1/a')
    expect(res.status).toBe(503)
    expect(baseFetch).toHaveBeenCalledTimes(4)
  })

  it('does NOT retry a plain POST insert (could be applied twice)', async () => {
    const { f, baseFetch } = setup([new TypeError('Failed to fetch'), ok()])
    await expect(
      f('https://x/rest/v1/exercises', { method: 'POST', body: '{}' }),
    ).rejects.toThrow('Failed to fetch')
    expect(baseFetch).toHaveBeenCalledTimes(1)
  })

  it('does NOT retry auth calls such as token refresh', async () => {
    const { f, baseFetch } = setup([status(503), ok()])
    const res = await f('https://x/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: '{}',
    })
    expect(res.status).toBe(503)
    expect(baseFetch).toHaveBeenCalledTimes(1)
  })

  it('retries a POST upsert (Prefer: resolution=merge-duplicates)', async () => {
    const { f, baseFetch } = setup([new TypeError('Failed to fetch'), ok()])
    const res = await f('https://x/rest/v1/workout_sets', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: '[]',
    })
    expect(res.status).toBe(200)
    expect(baseFetch).toHaveBeenCalledTimes(2)
  })

  it('retries DELETE (idempotent)', async () => {
    const { f, baseFetch } = setup([status(504), ok()])
    const res = await f('https://x/rest/v1/workout_sets', { method: 'DELETE' })
    expect(res.status).toBe(200)
    expect(baseFetch).toHaveBeenCalledTimes(2)
  })

  it('does not retry when the caller aborted the request', async () => {
    const controller = new AbortController()
    controller.abort()
    const abort = new DOMException('Aborted', 'AbortError')
    const { f, baseFetch } = setup([abort, ok()])
    await expect(
      f('https://x/rest/v1/a', { signal: controller.signal }),
    ).rejects.toBe(abort)
    expect(baseFetch).toHaveBeenCalledTimes(1)
  })
})
