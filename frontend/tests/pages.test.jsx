import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import DealerDashboard from '../src/pages/DealerDashboard.jsx'
import PersonalDashboard from '../src/pages/PersonalDashboard.jsx'
import BillsPage from '../src/pages/dealer/BillsPage.jsx'
import CustomersPage from '../src/pages/dealer/CustomersPage.jsx'
import ImportCostsPage from '../src/pages/dealer/ImportCostsPage.jsx'
import InventoryPage from '../src/pages/dealer/InventoryPage.jsx'
import ReportsPage from '../src/pages/dealer/ReportsPage.jsx'
import SalesPage from '../src/pages/dealer/SalesPage.jsx'
import DocumentsPage from '../src/pages/personal/DocumentsPage.jsx'
import ExpensesPage from '../src/pages/personal/ExpensesPage.jsx'
import RemindersPage from '../src/pages/personal/RemindersPage.jsx'
import VehiclesPage from '../src/pages/personal/VehiclesPage.jsx'
import StoreProvider from '../src/store/Store.jsx'
import { api, post } from '../src/lib/api.js'
import { add_days, today } from '../src/lib/dates.js'

const user = {
  id: 'u1',
  name: 'Test Person',
  email: 'a@example.com',
  new_email: '',
  showroom: 'Sample Motors',
  role: 'dealer',
  roles: ['personal', 'dealer'],
  joined_at: '2026-01-01T00:00:00Z',
  ai_consent: true,
}
const set_user = vi.fn()
vi.mock('../src/store/Session.jsx', () => ({
  useSession: () => ({ user, set_user, sign_out: vi.fn(), switch_role: vi.fn() }),
}))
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
vi.stubGlobal('matchMedia', () => ({
  matches: true,
  addEventListener() {},
  removeEventListener() {},
}))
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

// records
const month = today.slice(0, 7)
const car = {
  id: 'c1',
  make: 'Honda',
  model: 'Civic',
  year: 2019,
  plate: 'LEA 1',
  chassis: '',
  mileage: 82000,
  fuel: 'Petrol',
  ownership: 'Owned',
  archived: false,
}
const file = { id: 'f1', name: 'a.pdf', type: 'application/pdf', size: 5 }
const plan = { car: 'c1', type: 'Service', every_months: 0, every_km: 0, lead_days: 14 }
const personal = {
  cars: [car, { ...car, id: 'c2', model: 'City', plate: 'LEA 2', archived: true }],
  expenses: [
    { id: 'e1', car: 'c1', category: 'Fuel', amount: 7200, date: today, note: '27 litres' },
    {
      id: 'e2',
      car: 'c1',
      category: 'Repair',
      amount: 900,
      date: add_days(today, -35),
      note: 'Bulb',
    },
  ].map((row) => ({ ...row, receipt: file })),
  reminders: [
    { ...plan, id: 'r1', title: 'Oil change', date: add_days(today, 5), mileage: null },
    { ...plan, id: 'r2', title: 'Tyres', date: null, mileage: 81000 },
    { ...plan, id: 'r3', title: 'Wash', date: today, mileage: null, done_on: today },
  ],
  documents: [
    { id: 'd1', title: 'Policy', type: 'Insurance', car: 'c1', issued: null, file },
    { id: 'd2', title: 'Licence', type: 'Licence', car: null, issued: null, file },
  ].map((row, i) => ({ ...row, expires: i ? null : add_days(today, -2) })),
  totals: [{ month, car: 'c1', category: 'Fuel', amount: 7200, count: 1 }],
  alerts: [],
}
const stock = {
  id: 'k1',
  code: 'S-001',
  make: 'Toyota',
  model: 'Aqua',
  year: 2020,
  chassis: 'NHP10-1',
  imported: true,
  status: 'In stock',
  supplier: 'Seller',
  supplier_owed: 5,
  acquired: add_days(today, -70),
  asking: 4600000,
  costs: { purchase: 4000000, duty: 200000 },
  landed: 4200000,
  profit: 400000,
  foreign: { amount: 2000000, currency: 'JPY', rate: 2 },
  rate_source: 'Notice 12',
  rate_date: today,
  photos: [],
}
const dealer = {
  stock: [stock, { ...stock, id: 'k2', code: 'S-002', model: 'Prius', status: 'Sold' }],
  customers: [{ id: 'p1', name: 'A. Khan', phone: '0300 1234567', email: '', city: 'Lahore' }],
  sales: [
    {
      id: 's1',
      code: 'A-001',
      car: 'k2',
      customer: 'p1',
      date: today,
      price: 4500000,
      payments: [{ id: 'y1', date: today, amount: 1000000, method: 'Cash' }],
      paid: 1000000,
      balance: 3500000,
      cost: 4200000,
      linked: 0,
      profit: 300000,
    },
  ],
  bills: [
    {
      id: 'b1',
      category: 'Rent',
      amount: 90000,
      date: today,
      note: 'Rent',
      car: null,
      paid: false,
    },
  ],
  months: {
    [month]: {
      income: 4500000,
      cost: 4200000,
      gross: 300000,
      spent: 90000,
      net: 210000,
      received: 1000000,
    },
  },
  position: { receivable: 3500000, payable: 90010, stock: 4200000 },
}
const empty = (records) =>
  Object.fromEntries(
    Object.entries(records).map(([name, rows]) => [
      name,
      Array.isArray(rows) ? [] : name === 'months' ? {} : { receivable: 0, payable: 0, stock: 0 },
    ]),
  )

const pages = [
  ['personal', PersonalDashboard, '27 litres'],
  ['personal', VehiclesPage, 'LEA 1'],
  ['personal', ExpensesPage, '27 litres'],
  ['personal', RemindersPage, 'Oil change'],
  ['personal', DocumentsPage, 'Policy'],
  ['dealer', DealerDashboard, 'Toyota Prius 2020'],
  ['dealer', InventoryPage, 'Toyota Aqua 2020'],
  ['dealer', ImportCostsPage, 'Landed cost'],
  ['dealer', SalesPage, 'Toyota Prius 2020'],
  ['dealer', CustomersPage, 'A. Khan'],
  ['dealer', BillsPage, 'Rent'],
  ['dealer', ReportsPage, 'Net profit'],
]

let records
beforeEach(() => {
  api.mockImplementation(async (method, path) => (path.endsWith('records/') ? records : { user }))
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const open = (area, Page, path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider area={area}>
        <Page role={area} />
      </StoreProvider>
    </MemoryRouter>,
  )
const broken = /NaN|undefined|Infinity|\[object/

test.each(pages)('T-WEB-60 %s page %# shows its records', async (area, Page, text) => {
  records = area === 'dealer' ? dealer : personal
  open(area, Page)
  expect((await screen.findAllByText(text, { exact: false })).length).toBeGreaterThan(0)
  expect(document.body.textContent).not.toMatch(broken)
})

test.each(pages)('T-WEB-61 %s page %# works without records', async (area, Page) => {
  records = empty(area === 'dealer' ? dealer : personal)
  open(area, Page)
  expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy()
  expect(document.body.textContent).not.toMatch(broken)
})

test.each([
  ['personal', VehiclesPage, 'Edit', 'Registration number'],
  ['personal', RemindersPage, 'Edit', 'Due on'],
  ['personal', DocumentsPage, 'Open Policy', 'Document name'],
  ['dealer', InventoryPage, 'Toyota Aqua 2020', null],
  ['dealer', SalesPage, 'Toyota Prius 2020', 'Amount in PKR'],
  ['dealer', BillsPage, 'Rent', 'Amount in PKR'],
])('T-WEB-62 %s page %# opens a record', async (area, Page, name, label) => {
  records = area === 'dealer' ? dealer : personal
  open(area, Page)
  fireEvent.click((await screen.findAllByRole('button', { name }))[0])
  const form = document.querySelector('dialog[open]')
  expect(form).toBeTruthy()
  if (label) expect(screen.getByLabelText(label)).toBeTruthy()
  expect(form.textContent).not.toMatch(broken)
})
