let csrf = null
let loading = null
let renewing = null

export class ApiError extends Error {
  constructor(message, { status = 0, code, fields = {} } = {}) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

// low level request
async function send(method, path, body) {
  const headers = { Accept: 'application/json' }
  if (method !== 'GET') headers['X-CSRFToken'] = csrf ?? ''
  const is_form = body instanceof FormData
  if (body && !is_form) headers['Content-Type'] = 'application/json'
  try {
    return await fetch(`/api/${path}`, {
      method,
      headers,
      body: is_form ? body : body && JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
    })
  } catch {
    throw new ApiError('The server is not answering. Check your connection and try again')
  }
}

// error text
function to_error(response, data) {
  const options = { status: response.status, code: data?.code }
  const wait = Number(response.headers.get('Retry-After'))
  if (response.status === 429 && wait) {
    const minutes = Math.ceil(wait / 60)
    const time = minutes === 1 ? '1 minute' : `${minutes} minutes`
    return new ApiError(`Too many attempts. Try again in ${time}`, options)
  }
  // 503 carries our own words, other server errors do not
  if ((response.status >= 500 && response.status !== 503) || !data)
    return new ApiError('The server could not do that. Try again in a moment', options)
  if (data.detail) return new ApiError(data.detail, options)
  const fields = Object.fromEntries(
    Object.entries(data).map(([name, texts]) => [name, [texts].flat()[0]]),
  )
  return new ApiError(fields.non_field_errors ?? 'Check the marked fields', { ...options, fields })
}

async function read(response) {
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok) throw to_error(response, data)
  if (data?.csrf) csrf = data.csrf
  return data
}

// one at a time, so two replies cannot swap tokens
export function load_session() {
  loading ??= send('GET', 'auth/session/')
    .then(read)
    .finally(() => (loading = null))
  return loading
}

// a stale forgery token is replaced once
async function send_fresh(method, path, body) {
  if (method !== 'GET' && !csrf) await load_session()
  const response = await send(method, path, body)
  if (response.status !== 403 || method === 'GET') return response
  const data = await response
    .clone()
    .json()
    .catch(() => null)
  if (!data?.detail?.startsWith('CSRF')) return response
  await load_session()
  return send(method, path, body)
}

export function renew() {
  renewing ??= send_fresh('POST', 'auth/refresh/')
    .then(read)
    .finally(() => (renewing = null))
  return renewing
}

async function ask(method, path, body) {
  const response = await send_fresh(method, path, body)
  if (response.status !== 401) return response
  const { user } = await renew()
  if (user) return send_fresh(method, path, body)
  dispatchEvent(new Event('signed-out'))
  throw new ApiError('Your sign-in has ended. Sign in again', { status: 401 })
}

export const api = async (method, path, body) => read(await ask(method, path, body))

export async function api_blob(path) {
  const response = await ask('GET', path)
  return response.ok ? response.blob() : read(response)
}

export const post = (path, body) => api('POST', path, body)
