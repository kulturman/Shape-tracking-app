// fetch wrapper that retries transient failures (dropped connection, server
// waking up from a pause, gateway errors) a few times before giving up.
//
// Only requests that are safe to replay are retried, otherwise a request that
// reached the server but lost its response could be applied twice:
//   - GET / HEAD / DELETE / PUT / PATCH: idempotent
//   - POST only when it is a PostgREST upsert (`Prefer: resolution=...`)
// Plain inserts and auth calls (token refresh rotates the refresh token) are
// never retried.

type Options = {
  // Delay before each retry, in ms. Length = number of retries.
  delays?: number[]
  sleep?: (ms: number) => Promise<void>
  baseFetch?: typeof fetch
}

const RETRYABLE_STATUS = new Set([502, 503, 504, 520, 521, 522, 523, 524])
const IDEMPOTENT = new Set(['GET', 'HEAD', 'DELETE', 'PUT', 'PATCH'])

function isReplayable(input: RequestInfo | URL, init?: RequestInit): boolean {
  const method = (
    init?.method ??
    (input instanceof Request ? input.method : 'GET')
  ).toUpperCase()
  if (IDEMPOTENT.has(method)) return true
  if (method !== 'POST') return false

  const headers = new Headers(
    init?.headers ?? (input instanceof Request ? input.headers : undefined),
  )
  return (headers.get('Prefer') ?? '').includes('resolution=')
}

export function createRetryFetch({
  delays = [400, 1200, 2500],
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  baseFetch = (...args) => fetch(...args),
}: Options = {}): typeof fetch {
  return async (input, init) => {
    if (!isReplayable(input, init)) return baseFetch(input, init)

    for (let attempt = 0; ; attempt++) {
      const lastAttempt = attempt >= delays.length
      try {
        const res = await baseFetch(input, init)
        if (!RETRYABLE_STATUS.has(res.status) || lastAttempt) return res
      } catch (err) {
        // Never retry a request the caller cancelled on purpose.
        if (init?.signal?.aborted || lastAttempt) throw err
      }
      await sleep(delays[attempt])
    }
  }
}
