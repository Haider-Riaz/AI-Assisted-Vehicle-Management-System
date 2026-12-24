import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../src/App.jsx'

const open = () =>
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('T-WEB-70 the first page says that the server is running', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  open()
  expect(screen.getByText('Checking the server…')).toBeTruthy()
  expect(await screen.findByText('The server and database are running.')).toBeTruthy()
})

test.each([
  ['an error', () => Promise.resolve({ ok: false })],
  ['no connection', () => Promise.reject(new TypeError('Failed to fetch'))],
])('T-WEB-71 the first page explains %s', async (name, answer) => {
  vi.stubGlobal('fetch', vi.fn(answer))
  open()
  expect(await screen.findByText(/does not answer/)).toBeTruthy()
})
