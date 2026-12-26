import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, post } from '../src/lib/api.js'
import ProfilePage from '../src/pages/ProfilePage.jsx'
import { useSession } from '../src/store/Session.jsx'

vi.mock('../src/lib/api.js', async (load) => ({
  ...(await load()),
  api: vi.fn(),
  post: vi.fn(),
}))
vi.mock('../src/components/AlertBell.jsx', () => ({ default: () => null }))
vi.mock('../src/store/Session.jsx', () => ({ useSession: vi.fn() }))

// missing in the test browser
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
  showroom: '',
  email: 'owner@example.com',
  new_email: '',
  role: 'personal',
  roles: ['personal'],
  joined_at: '2026-12-01T08:00:00Z',
}
const set_user = vi.fn()
const switch_role = vi.fn()

function open(role, user = owner) {
  useSession.mockReturnValue({ user, set_user, switch_role, sign_out: vi.fn() })
  render(
    <MemoryRouter>
      <ProfilePage role={role} />
    </MemoryRouter>,
  )
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => vi.clearAllMocks())
afterEach(cleanup)

test('T-WEB-63 the profile page saves a new name', async () => {
  api.mockResolvedValue({ user: { ...owner, name: 'New Name' } })
  open('personal')
  expect(screen.getByRole('button', { name: 'Save details' }).disabled).toBe(true)
  type('Your name', 'New Name')
  press('Save details')
  await waitFor(() => expect(set_user).toHaveBeenCalled())
  expect(api).toHaveBeenCalledWith('PATCH', 'auth/profile/', { name: 'New Name' })
})

test('T-WEB-75 a new email needs the current password', async () => {
  post.mockResolvedValue({ user: { ...owner, new_email: 'new@example.com' } })
  open('personal')
  press('Change email')
  type('New email', 'new@example.com')
  press('Send link')
  expect(screen.getByText('Enter your current password')).toBeTruthy()
  expect(post).not.toHaveBeenCalled()
  type('Current password', 'Karachi-Road-2026')
  press('Send link')
  await waitFor(() => expect(set_user).toHaveBeenCalled())
  expect(post.mock.calls[0][0]).toBe('auth/email/')
})

test('T-WEB-76 a dealership profile needs a showroom name', async () => {
  post.mockResolvedValue({ user: { ...owner, roles: ['personal', 'dealer'] } })
  open('personal')
  press('Add a dealership profile')
  press('Add a dealership profile')
  expect(screen.getByText('Enter your showroom name')).toBeTruthy()
  type('Showroom name', 'Sample Motors')
  press('Add a dealership profile')
  await waitFor(() => expect(post).toHaveBeenCalled())
  expect(post).toHaveBeenCalledWith('auth/roles/', { role: 'dealer', showroom: 'Sample Motors' })
})

test('T-WEB-77 an account with both profiles can switch', async () => {
  open('personal', { ...owner, showroom: 'Sample Motors', roles: ['personal', 'dealer'] })
  const buttons = screen.getAllByRole('button', { name: /Switch to dealership/ })
  fireEvent.click(buttons.at(-1))
  await waitFor(() => expect(switch_role).toHaveBeenCalledWith('dealer'))
})

test('T-WEB-95 the agreement to the assistant can be taken back', async () => {
  api.mockResolvedValue({ user: { ...owner, ai_consent: false } })
  open('personal', { ...owner, ai_consent: true })
  press('Turn off the assistant')
  await waitFor(() => expect(set_user).toHaveBeenCalledWith({ ...owner, ai_consent: false }))
  expect(api).toHaveBeenCalledWith('PATCH', 'auth/profile/', { ai_consent: false })
})
