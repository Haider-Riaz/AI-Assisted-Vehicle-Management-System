import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import Guard from '../src/components/Guard.jsx'
import ForgotPage from '../src/pages/ForgotPage.jsx'
import LoginPage from '../src/pages/LoginPage.jsx'
import SignupPage from '../src/pages/SignupPage.jsx'
import { ApiError, post } from '../src/lib/api.js'

let user
vi.mock('../src/store/Session.jsx', () => ({ useSession: () => ({ user }) }))
vi.mock('../src/store/Store.jsx', () => ({ default: ({ children }) => children }))
vi.mock('../src/lib/api.js', async (original) => ({ ...(await original()), post: vi.fn() }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

// guards
test.each([
  [null, '/personal', 'login page'],
  [null, '/dealer', 'login page'],
  [{ id: 1, role: 'personal', roles: ['personal'] }, '/personal', 'owner page'],
  [{ id: 1, role: 'personal', roles: ['personal'] }, '/dealer', 'owner page'],
  [{ id: 2, role: 'dealer', roles: ['dealer'] }, '/personal', 'dealer page'],
  [{ id: 3, role: 'dealer', roles: ['personal', 'dealer'] }, '/personal', 'owner page'],
  [{ id: 3, role: 'personal', roles: ['personal', 'dealer'] }, '/dealer', 'dealer page'],
])('T-WEB-10 opens only allowed pages %#', (next_user, path, shown) => {
  user = next_user
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element="login page" />
        <Route element={<Guard role="personal" />}>
          <Route path="/personal" element="owner page" />
        </Route>
        <Route element={<Guard role="dealer" />}>
          <Route path="/dealer" element="dealer page" />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  expect(screen.getByText(shown)).toBeTruthy()
})

// forms
function open(page, enter_app = vi.fn()) {
  render(
    <MemoryRouter>
      <Routes>
        <Route element={<Outlet context={{ enter_app, leaving: false }} />}>
          <Route path="/" element={page} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return enter_app
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))

test('T-WEB-11 empty login is stopped before the server', () => {
  open(<LoginPage />)
  press('Sign in')
  expect(screen.getByText('Enter your email address')).toBeTruthy()
  expect(post).not.toHaveBeenCalled()
})

test('T-WEB-12 login opens the dashboard of the returned user', async () => {
  const enter_app = open(<LoginPage />)
  post.mockResolvedValue({ user: { role: 'dealer' } })
  type('Email', 'a@example.com')
  type('Password', 'secret')
  press('Sign in')
  await vi.waitFor(() => expect(enter_app).toHaveBeenCalledWith({ role: 'dealer' }))
})

test('T-WEB-13 shows why a login failed and offers a new link', async () => {
  const enter_app = open(<LoginPage />)
  post.mockRejectedValue(new ApiError('Confirm your email first', { code: 'unverified' }))
  type('Email', 'a@example.com')
  type('Password', 'secret')
  press('Sign in')
  expect(await screen.findByText('Confirm your email first')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Send the link again' })).toBeTruthy()
  expect(enter_app).not.toHaveBeenCalled()
})

test('T-WEB-14 dealer sign-up asks for a showroom', () => {
  open(<SignupPage />)
  press('Dealership')
  press('Create account')
  expect(screen.getByText('Enter your showroom name')).toBeTruthy()
  expect(post).not.toHaveBeenCalled()
})

test('T-WEB-15 sign-up shows server errors on the field', async () => {
  open(<SignupPage />)
  post.mockRejectedValue(
    new ApiError('Check the marked fields', {
      fields: { password: 'This password is too common.' },
    }),
  )
  type('Your name', 'Test')
  type('Email', 'a@example.com')
  type('Password', 'Password-1234')
  press('Create account')
  expect(await screen.findByText('This password is too common.')).toBeTruthy()
})

test('T-WEB-64 a forgotten password gives the same answer for every address', async () => {
  open(<ForgotPage />)
  post.mockResolvedValue({})
  type('Email', 'a@example.com')
  press('Send link')
  expect(await screen.findByText(/If that address has an account/)).toBeTruthy()
})
