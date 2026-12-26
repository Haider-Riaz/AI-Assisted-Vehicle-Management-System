import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// missing in the test browser
vi.mock('../src/components/RaceLine.jsx', () => ({ default: () => null }))
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}
Element.prototype.scrollIntoView = () => {}
vi.stubGlobal('matchMedia', () => ({ matches: true }))
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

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
  const kinds = [
    'cars',
    'expenses',
    'reminders',
    'documents',
    'totals',
    'alerts',
    'stock',
    'customers',
    'sales',
    'bills',
  ]
  const records = Object.fromEntries(kinds.map((kind) => [kind, []]))
  return new Response(JSON.stringify({ user, csrf: 'token', ...records }))
}

beforeEach(async () => {
  vi.resetModules()
  vi.stubGlobal('fetch', vi.fn(answer))
  App = (await import('../src/App.jsx')).default
})
afterEach(() => {
  cleanup()
  localStorage.clear()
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
  expect(await screen.findAllByText('Sample Owner')).not.toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy()
})

test('T-WEB-72 the theme button changes the colours and remembers the choice', async () => {
  user = null
  document.documentElement.dataset.theme = 'light'
  open('/login')
  fireEvent.click(await screen.findByRole('button', { name: 'Use dark mode' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('theme')).toBe('dark')
  expect(screen.getByRole('button', { name: 'Use light mode' })).toBeTruthy()
})

test('T-WEB-73 the menu on phones opens, and closes with Escape', async () => {
  user = owner
  open('/personal')
  fireEvent.click(await screen.findByRole('button', { name: 'Open menu' }))
  expect(screen.getByRole('button', { name: 'Close menu' })).toBeTruthy()
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.queryByRole('button', { name: 'Close menu' })).toBeNull()
})

test('T-WEB-74 a sign-out that fails is explained', async () => {
  user = owner
  open('/personal')
  const button = await screen.findByRole('button', { name: 'Sign out' })
  fetch.mockRejectedValue(new TypeError('failed'))
  fireEvent.click(button)
  expect(await screen.findByText(/not answering/)).toBeTruthy()
})
