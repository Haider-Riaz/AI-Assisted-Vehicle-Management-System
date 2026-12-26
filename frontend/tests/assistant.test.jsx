import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import AssistantPanel from '../src/components/AssistantPanel.jsx'
import { ApiError, api, post } from '../src/lib/api.js'

let user
const set_user = vi.fn()
vi.mock('../src/store/Session.jsx', () => ({ useSession: () => ({ user, set_user }) }))
vi.mock('../src/lib/api.js', async (original) => ({
  ...(await original()),
  api: vi.fn(),
  post: vi.fn(),
}))
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}
Element.prototype.scrollIntoView = () => {}

beforeEach(() => (user = { ai_consent: true }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})
const open = () => render(<AssistantPanel open role="dealer" on_close={vi.fn()} />)
const ask = (text) => {
  fireEvent.change(screen.getByLabelText('Your question'), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
}
const reply = { answer: 'A. Khan owes it.', sources: ['Sale A-001'], missing: '', more_sources: 0 }

test('T-WEB-50 asks for agreement before any question', async () => {
  user = { ai_consent: false }
  api.mockResolvedValue({ user: { ai_consent: true } })
  open()
  expect(screen.queryByLabelText('Your question')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Agree and continue' }))
  await vi.waitFor(() => expect(set_user).toHaveBeenCalledWith({ ai_consent: true }))
  expect(post).not.toHaveBeenCalled()
})

test('T-WEB-51 shows the answer with its records and sends the talk so far', async () => {
  post.mockResolvedValue(reply)
  open()
  ask('Who owes me money?')
  expect(await screen.findByText('A. Khan owes it.')).toBeTruthy()
  expect(screen.getByText('Sale A-001')).toBeTruthy()
  ask('How much?')
  await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(2))
  expect(post.mock.calls[1][1]).toEqual({
    role: 'dealer',
    question: 'How much?',
    history: [
      { who: 'user', text: 'Who owes me money?' },
      { who: 'assistant', text: 'A. Khan owes it.' },
    ],
  })
})

test('T-WEB-52 marks figures that are not in the records', async () => {
  post.mockResolvedValue({ ...reply, unchecked: true, missing: 'sales before May' })
  open()
  ask('Total?')
  expect(await screen.findByText(/not found in your records/)).toBeTruthy()
  expect(screen.getByText('Missing: sales before May')).toBeTruthy()
})

test('T-WEB-53 a failure keeps the question and stays out of the talk', async () => {
  post.mockRejectedValueOnce(new ApiError('The AI has reached its limit for now'))
  post.mockResolvedValue(reply)
  open()
  ask('Who owes me money?')
  expect(await screen.findByText('The AI has reached its limit for now')).toBeTruthy()
  expect(screen.getByLabelText('Your question').value).toBe('Who owes me money?')
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
  await screen.findByText('A. Khan owes it.')
  expect(post.mock.calls[1][1].history).toEqual([])
})

test('T-WEB-54 text from the AI is shown as text', async () => {
  post.mockResolvedValue({ ...reply, answer: '<img src=x onerror=alert(1)>' })
  open()
  ask('Hi')
  expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeTruthy()
  expect(document.querySelector('img')).toBeNull()
})

test('T-WEB-94 a suggested question is asked with one click', async () => {
  post.mockResolvedValue(reply)
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Who still owes me money?' }))
  expect(await screen.findByText('A. Khan owes it.')).toBeTruthy()
  expect(post).toHaveBeenCalledWith('assistant/', {
    role: 'dealer',
    question: 'Who still owes me money?',
    history: [],
  })
})
