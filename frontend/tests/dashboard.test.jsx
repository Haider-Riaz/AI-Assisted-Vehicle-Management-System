import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import DealerDashboard from '../src/pages/DealerDashboard.jsx'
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

const open = (area = 'personal') =>
  render(
    <MemoryRouter>
      <StoreProvider area={area}>
        {area === 'personal' ? <PersonalDashboard /> : <DealerDashboard />}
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

// dealership
const stock = {
  make: 'Toyota',
  year: 2020,
  chassis: 'NHP10-1',
  supplier: 'Seller',
  supplier_owed: 0,
  status: 'In stock',
  rate_source: '',
  rate_date: null,
  foreign: null,
  photos: [],
}
const showroom = () => ({
  stock: [
    {
      ...stock,
      id: 'k1',
      code: 'S-001',
      model: 'Aqua',
      imported: true,
      acquired: add_days(today, -61),
      costs: { purchase: 4000000 },
      landed: 4000000,
      asking: 4600000,
      profit: 600000,
    },
    {
      ...stock,
      id: 'k2',
      code: 'S-002',
      model: 'Vitz',
      imported: false,
      acquired: add_days(today, -60),
      costs: { purchase: 2000000 },
      landed: 2000000,
      asking: 1900000,
      profit: -100000,
    },
  ],
  customers: [],
  sales: [],
  bills: [],
  months: {},
  position: { receivable: 0, payable: 0, stock: 6000000 },
})

test('T-WEB-92 only cars over 60 days are counted as slow', async () => {
  records = showroom()
  open('dealer')
  expect(await screen.findByText('2 cars, 1 imported')).toBeTruthy()
  expect(screen.getByText('PKR 6.00m')).toBeTruthy()
  expect(screen.getByText('car still unsold')).toBeTruthy()
})

test('T-WEB-93 a car chosen in the chart shows its costs', async () => {
  records = showroom()
  open('dealer')
  expect(await screen.findByRole('heading', { name: 'Toyota Aqua 2020' })).toBeTruthy()
  const car = await screen.findByRole('button', { name: /Vitz 2020, 60 days, PKR 0.10m loss/ })
  fireEvent.keyDown(car, { key: 'Enter' })
  expect(screen.getByRole('heading', { name: 'Toyota Vitz 2020' })).toBeTruthy()
  expect(screen.getByText('Expected loss')).toBeTruthy()
})
