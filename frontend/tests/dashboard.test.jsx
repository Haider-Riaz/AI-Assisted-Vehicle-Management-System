import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import PersonalDashboard from '../src/pages/PersonalDashboard.jsx'
import StoreProvider from '../src/store/Store.jsx'
import { api } from '../src/lib/api.js'
import { add_days, add_months, today } from '../src/lib/dates.js'

vi.mock('../src/lib/api.js', async (original) => ({ ...(await original()), api: vi.fn() }))
vi.mock('../src/components/AppShell.jsx', () => ({
  default: ({ children, on_search }) => (
    <>
      {on_search && (
        <input aria-label="Search" onChange={(event) => on_search(event.target.value)} />
      )}
      {children}
    </>
  ),
}))
vi.stubGlobal('matchMedia', () => ({ matches: true }))
vi.stubGlobal(
  'ResizeObserver',
  class {
    constructor(tell) {
      this.tell = tell
    }
    observe(target) {
      this.tell([{ target, contentRect: { width: 900, height: 300 } }])
    }
    disconnect() {}
  },
)

const last_month = add_months(`${today.slice(0, 7)}-01`, -1).slice(0, 7)
const car = { make: 'Honda', mileage: 82000, archived: false }
const plan = { car: 'c1', type: 'Service', every_months: 0, every_km: 0, lead_days: 14 }
const cost = { car: 'c1', mileage: null, receipt: null }
let records

beforeEach(() => {
  records = {
    cars: [
      { ...car, id: 'c1', model: 'Civic' },
      { ...car, id: 'c2', model: 'City' },
    ],
    expenses: [
      { ...cost, id: 'e1', category: 'Fuel', amount: 7200, date: today, note: '27 litres' },
      { ...cost, id: 'e2', category: 'Repair', amount: 800, date: today, note: 'Bulb', car: 'c2' },
      {
        ...cost,
        id: 'e3',
        category: 'Service',
        amount: 9500,
        date: `${last_month}-01`,
        note: 'Oil change',
      },
    ],
    reminders: [
      { ...plan, id: 'r1', title: 'Tyres', date: add_days(today, -1), mileage: null },
      { ...plan, id: 'r2', title: 'Insurance', date: add_days(today, 40), mileage: null },
    ],
    documents: [],
    totals: [],
    alerts: [],
  }
  api.mockImplementation(async () => records)
})
afterEach(cleanup)

const open = () =>
  render(
    <MemoryRouter>
      <StoreProvider area="personal">
        <PersonalDashboard />
      </StoreProvider>
    </MemoryRouter>,
  )

test('T-WEB-86 the month is compared with the same day of last month', async () => {
  open()
  expect(await screen.findByText('Your 2 cars this month')).toBeTruthy()
  expect(screen.getByText(/^PKR 1,500 less than by/)).toBeTruthy()
  expect(await screen.findByRole('img', { name: /spending is PKR 8,000 by day/ })).toBeTruthy()
  expect(screen.getByText('1 fill-up')).toBeTruthy()
  expect(screen.getByText('1 job')).toBeTruthy()
  expect(screen.getByText('1 overdue')).toBeTruthy()
})

test('T-WEB-87 a new account is asked for its first car', async () => {
  records = { ...records, cars: [], expenses: [], reminders: [] }
  open()
  expect(await screen.findByText('Welcome to apexfleet.ai')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Add car' })).toBeTruthy()
})

test('T-WEB-88 the search narrows the list of expenses', async () => {
  open()
  const table = within(await screen.findByRole('table'))
  expect(table.getAllByRole('row')).toHaveLength(4)
  fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'fuel' } })
  expect(table.getByText('27 litres')).toBeTruthy()
  expect(table.queryByText('Bulb')).toBeNull()
  fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'nothing like this' } })
  expect(screen.getByText(/No expense matches/)).toBeTruthy()
})
