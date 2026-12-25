import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const reply = (status, data, headers) =>
  new Response(data === undefined ? null : JSON.stringify(data), { status, headers })

let calls
let answers
let api
let load_session
let renew

beforeEach(async () => {
  vi.resetModules()
  calls = []
  answers = {}
  vi.stubGlobal('fetch', async (path, options) => {
    calls.push([options.method, path, options.headers['X-CSRFToken']])
    const queue = answers[path]
    return queue.length > 1 ? queue.shift() : queue[0].clone()
  })
  answers['/api/auth/session/'] = [reply(200, { user: null, csrf: 'token-1' })]
  ;({ api, load_session, renew } = await import('../src/lib/api.js'))
})
afterEach(() => vi.unstubAllGlobals())

test('T-WEB-01 fetches a forgery token before the first change', async () => {
  answers['/api/cars/'] = [reply(200, { ok: true })]
  expect(await api('POST', 'cars/', { a: 1 })).toEqual({ ok: true })
  expect(calls[1]).toEqual(['POST', '/api/cars/', 'token-1'])
})

test('T-WEB-02 renews an ended login once and repeats the request', async () => {
  answers['/api/cars/'] = [reply(401, {}), reply(401, {}), reply(200, [1])]
  answers['/api/auth/refresh/'] = [reply(200, { user: { id: 1 } })]
  await Promise.all([api('GET', 'cars/'), api('GET', 'cars/')])
  expect(calls.filter(([, path]) => path.endsWith('refresh/'))).toHaveLength(1)
})

test('T-WEB-03 announces when the login cannot be renewed', async () => {
  const heard = vi.fn()
  addEventListener('signed-out', heard)
  answers['/api/cars/'] = [reply(401, {})]
  answers['/api/auth/refresh/'] = [reply(200, { user: null })]
  await expect(api('GET', 'cars/')).rejects.toThrow('Sign in again')
  expect(heard).toHaveBeenCalledOnce()
})

test('T-WEB-04 refreshes a stale forgery token and repeats', async () => {
  answers['/api/cars/'] = [reply(403, { detail: 'CSRF Failed: x' }), reply(204)]
  expect(await api('POST', 'cars/')).toBeNull()
})

test('T-WEB-07 a first visit asks for one token and recovers from a wrong one', async () => {
  answers['/api/auth/refresh/'] = [
    reply(403, { detail: 'CSRF Failed: x' }),
    reply(200, { user: null }),
  ]
  await Promise.all([load_session(), load_session()])
  expect(calls).toHaveLength(1)
  expect(await renew()).toEqual({ user: null })
})

test.each([
  [reply(400, { email: ['Enter a valid email address.'] }), 'Check the marked fields'],
  [reply(429, { detail: 'x' }, { 'Retry-After': '90' }), 'Try again in 2 minutes'],
  [reply(429, { detail: 'Too many attempts. Wait 15 minutes' }), 'Wait 15 minutes'],
  [reply(500, { detail: 'secret trace' }), 'The server could not do that'],
  [reply(503, { detail: 'Enter it by hand' }), 'Enter it by hand'],
  [new Response('<html>', { status: 502 }), 'The server could not do that'],
])('T-WEB-05 turns failures into plain messages %#', async (answer, text) => {
  answers['/api/cars/'] = [answer]
  await expect(api('GET', 'cars/')).rejects.toThrow(text)
})

test('T-WEB-06 explains a lost connection', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('failed')))
  await expect(api('GET', 'cars/')).rejects.toThrow('not answering')
})
