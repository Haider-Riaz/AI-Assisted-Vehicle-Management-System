import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const owner = {
  id: 1,
  name: 'Sample Owner',
  email: 'owner@example.com',
  role: 'personal',
  roles: ['personal'],
}

let user
let App

// a small stand-in for the server
async function answer(path) {
  if (path.endsWith('logout/')) user = null
  if (path.endsWith('logout/')) return new Response(null, { status: 204 })
  return new Response(JSON.stringify({ user, csrf: 'token' }))
}

beforeEach(async () => {
  vi.resetModules()
  vi.stubGlobal('fetch', vi.fn(answer))
  App = (await import('../src/App.jsx')).default
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

test.each(['/', '/personal', '/dealer', '/unknown'])(
  'T-WEB-70 a visitor who opens %s has to sign in',
  async (path) => {
    user = null
    open(path)
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy()
  },
)

test('T-WEB-71 a signed-in user opens their own profile and signs out', async () => {
  user = owner
  open('/dealer')
  expect(await screen.findByText('Sample Owner')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy()
})
