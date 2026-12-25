import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import DocumentsPage from '../src/pages/personal/DocumentsPage.jsx'
import ExpenseForm from '../src/pages/personal/ExpenseForm.jsx'
import ExpensesPage from '../src/pages/personal/ExpensesPage.jsx'
import RemindersPage from '../src/pages/personal/RemindersPage.jsx'
import VehiclesPage from '../src/pages/personal/VehiclesPage.jsx'
import AlertBell from '../src/components/AlertBell.jsx'
import StoreProvider from '../src/store/Store.jsx'
import { ApiError, api } from '../src/lib/api.js'
import { add_days, today } from '../src/lib/dates.js'
import { file_id } from '../src/lib/files.js'
import { reminder_state } from '../src/store/ledger.js'
import { amount_error, file_error, past_date_error } from '../src/lib/validate.js'

vi.mock('../src/lib/api.js', async (original) => ({ ...(await original()), api: vi.fn() }))
vi.mock('../src/components/AppShell.jsx', () => ({ default: ({ children }) => children }))
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

const car = { id: 'c1', make: 'Honda', model: 'Civic', plate: 'LEA 1', year: 2019, mileage: 82000 }
const reminder = { id: 'r1', car: 'c1', title: 'Oil change', type: 'Service', lead_days: 14 }
let records
let answer

beforeEach(() => {
  records = {
    cars: [{ ...car, archived: false }],
    expenses: [],
    reminders: [],
    documents: [],
    totals: [],
    alerts: [],
  }
  answer = () => ({})
  api.mockImplementation(async (method, path, body) =>
    path === 'personal/records/' ? records : answer(method, path, body),
  )
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const open = (page) =>
  render(
    <MemoryRouter>
      <StoreProvider area="personal">{page}</StoreProvider>
    </MemoryRouter>,
  )
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))
const changes = () => api.mock.calls.filter(([method]) => method !== 'GET')

// store
test('T-WEB-20 a new account is asked for its first car', async () => {
  records.cars = []
  open(<VehiclesPage />)
  expect(await screen.findByText('Add your first car')).toBeTruthy()
})

test('T-WEB-21 offers another try when records do not load', async () => {
  api.mockRejectedValueOnce(new ApiError('The server is not answering'))
  open(<p>the page</p>)
  expect(await screen.findByText('The server is not answering')).toBeTruthy()
  press('Try again')
  expect(await screen.findByText('the page')).toBeTruthy()
})

// expense form
test('T-WEB-22 saves an expense once and closes', async () => {
  const close = vi.fn()
  open(<ExpenseForm on_close={close} />)
  await screen.findByLabelText('Amount in PKR')
  type('Amount in PKR', '6,500')
  type('What was it for?', '25 litres')
  press('Save expense')
  fireEvent.submit(document.querySelector('form'))
  await vi.waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(changes()).toEqual([
    [
      'POST',
      'personal/expenses/',
      {
        car: 'c1',
        category: 'Fuel',
        date: today,
        note: '25 litres',
        amount: 6500,
        mileage: null,
        receipt: null,
      },
    ],
  ])
})

test('T-WEB-23 keeps the form open when saving fails', async () => {
  const close = vi.fn()
  answer = () => {
    throw new ApiError('Nothing was saved. Try again in a moment', { fields: {} })
  }
  open(<ExpenseForm on_close={close} />)
  await screen.findByLabelText('Amount in PKR')
  type('Amount in PKR', '6500')
  type('What was it for?', '25 litres')
  press('Save expense')
  expect(await screen.findByText(/Nothing was saved/)).toBeTruthy()
  expect(screen.getByLabelText('Amount in PKR').value).toBe('6500')
  expect(close).not.toHaveBeenCalled()
})

test('T-WEB-24 stops an empty expense before the server', async () => {
  open(<ExpenseForm on_close={vi.fn()} />)
  await screen.findByLabelText('Amount in PKR')
  press('Save expense')
  expect(screen.getByText(/Enter an amount in numbers/)).toBeTruthy()
  expect(changes()).toEqual([])
})

test('T-WEB-83 a month and a category narrow the list', async () => {
  const month = today.slice(0, 7)
  const base = { car: 'c1', date: today, mileage: null, receipt: null }
  records.expenses = [
    { ...base, id: 'e1', category: 'Fuel', amount: 6500, note: '25 litres' },
    { ...base, id: 'e2', category: 'Service', amount: 14000, note: 'Oil change' },
  ]
  records.totals = [
    { month, car: 'c1', category: 'Fuel', amount: 6500, count: 1 },
    { month, car: 'c1', category: 'Service', amount: 14000, count: 1 },
  ]
  open(<ExpensesPage />)
  expect(await screen.findByText(/^PKR 20,500 spent in/)).toBeTruthy()
  expect(screen.getByText('2 expenses, PKR 20,500')).toBeTruthy()
  type('Category', 'Service')
  expect(screen.getByText('1 expense, PKR 14,000')).toBeTruthy()
  expect(screen.queryByText('25 litres')).toBeNull()
})

// vehicle form
const fill = () => {
  type('Company', 'Suzuki')
  type('Model', 'Alto')
  type('Year', '2021')
  type('Mileage in km', '12,500')
}

test('T-WEB-32 a repeated number plate is stopped before the server', async () => {
  open(<VehiclesPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add car' }))
  fill()
  type('Registration number', 'lea 1')
  fireEvent.submit(document.querySelector('form'))
  expect(screen.getByText('You already have a car with this number')).toBeTruthy()
  expect(changes()).toEqual([])
})

test('T-WEB-33 a new car is saved with a plain mileage', async () => {
  open(<VehiclesPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add car' }))
  answer = () => ({ id: 'c2' })
  fill()
  type('Registration number', 'LEB 2')
  fireEvent.submit(document.querySelector('form'))
  expect(await screen.findByText('Car added')).toBeTruthy()
  expect(changes()[0].slice(0, 2)).toEqual(['POST', 'personal/vehicles/'])
  expect(changes()[0][2]).toMatchObject({ make: 'Suzuki', mileage: 12500 })
})

test('T-WEB-34 archiving a car can be undone', async () => {
  open(<VehiclesPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Archive' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await vi.waitFor(() => expect(changes()).toHaveLength(2))
  expect(changes().map((call) => call[2])).toEqual([{ archived: true }, { archived: false }])
})

// reminders
test('T-WEB-25 a snooze can be undone', async () => {
  const due = add_days(today, 3)
  records.reminders = [{ ...reminder, date: due, mileage: null }]
  answer = () => ({ ...reminder, date: add_days(due, 7) })
  open(<RemindersPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Snooze a week' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await screen.findByText('Undone')
  expect(changes().map(([, path]) => path)).toEqual([
    'personal/reminders/r1/snooze/',
    'personal/reminders/r1/undo/',
  ])
})

test.each([
  [-1, null, { late: true, soon: false }],
  [0, null, { late: false, soon: true }],
  [14, null, { late: false, soon: true }],
  [15, null, { late: false, soon: false }],
  [null, 81999, { late: true }],
  [null, 82500, { late: false, soon: true }],
  [null, 82501, { late: false, soon: false }],
])('T-WEB-26 reminder state at %s days, %s km', (days, mileage, state) => {
  const date = days === null ? null : add_days(today, days)
  expect(reminder_state({ ...reminder, date, mileage }, car)).toMatchObject(state)
})

// input rules
test.each([
  ['', false],
  ['0', false],
  ['0.01', true],
  ['6,500.50', true],
  ['1.234', false],
  ['-5', false],
  ['1e5', false],
  ['10000000', true],
  ['10000001', false],
])('T-WEB-27 amount %s', (value, fine) => {
  expect(!amount_error(value, { max: 10000000 })).toBe(fine)
})

test('T-WEB-28 dates may be today but not tomorrow', () => {
  expect(past_date_error(today, today)).toBeUndefined()
  expect(past_date_error(add_days(today, 1), today)).toBeTruthy()
})

test.each([
  ['a.pdf', 'application/pdf', '%PDF-1.4', true],
  ['a.jpg', 'image/jpeg', 'not a photo', false],
  ['a.svg', 'image/svg+xml', '<svg>', false],
])('T-WEB-29 checks file %s', async (name, kind, content, fine) => {
  expect(!(await file_error(new File([content], name, { type: kind })))).toBe(fine)
})

test('T-WEB-30 uploads a file only once', async () => {
  answer = () => ({ id: 'f1' })
  const value = { name: 'a.pdf', type: 'application/pdf', file: new File(['%PDF'], 'a.pdf') }
  expect([await file_id(value), await file_id(value), await file_id(null)]).toEqual([
    'f1',
    'f1',
    null,
  ])
  expect(changes()).toHaveLength(1)
})

// documents
test('T-WEB-35 a document needs a file and a name', async () => {
  open(<DocumentsPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add document' }))
  fireEvent.submit(document.querySelector('form'))
  expect(screen.getByText('Choose a file to upload')).toBeTruthy()
  expect(screen.getByText('Name the document')).toBeTruthy()
  expect(changes()).toEqual([])
})

test('T-WEB-36 an expired document is shown first and marked', async () => {
  const file = { id: 'f1', name: 'a.pdf', type: 'application/pdf', size: 10 }
  records.documents = [
    { id: 'd1', title: 'Licence', type: 'Licence', expires: add_days(today, 100), file },
    { id: 'd2', title: 'Policy', type: 'Insurance', expires: add_days(today, -1), file },
  ]
  open(<DocumentsPage />)
  expect(await screen.findByText('Expired 1 day ago')).toBeTruthy()
  expect(screen.getByText('1 document has expired')).toBeTruthy()
  const names = screen.getAllByRole('button', { name: /^Open (Licence|Policy)/ })
  expect(names[0].getAttribute('aria-label')).toBe('Open Policy')
})

// alerts
test('T-WEB-31 the bell counts alerts, explains a failed email and clears them', async () => {
  records.alerts = [
    {
      id: 'a1',
      title: 'Oil change',
      car: 'Honda Civic',
      stage: 'late',
      text: '3 days overdue',
      email_state: 'retrying',
    },
  ]
  open(<AlertBell />)
  fireEvent.click(await screen.findByRole('button', { name: '1 new alert' }))
  expect(screen.getByText('3 days overdue')).toBeTruthy()
  expect(screen.getByText(/We will try again/)).toBeTruthy()
  records.alerts = []
  press('Clear alerts')
  expect(await screen.findByRole('button', { name: 'No new alerts' })).toBeTruthy()
  expect(changes()[0][1]).toBe('personal/alerts/seen/')
})
