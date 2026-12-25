import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import VehiclesPage from '../src/pages/personal/VehiclesPage.jsx'
import StoreProvider from '../src/store/Store.jsx'
import { ApiError, api } from '../src/lib/api.js'
import { add_days, today } from '../src/lib/dates.js'
import { amount_error, past_date_error } from '../src/lib/validate.js'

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
let records
let answer

beforeEach(() => {
  records = { cars: [{ ...car, archived: false }] }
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
