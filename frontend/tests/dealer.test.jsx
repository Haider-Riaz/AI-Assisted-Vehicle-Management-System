import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import BillsPage from '../src/pages/dealer/BillsPage.jsx'
import ImportCostsPage from '../src/pages/dealer/ImportCostsPage.jsx'
import CustomersPage from '../src/pages/dealer/CustomersPage.jsx'
import InventoryPage from '../src/pages/dealer/InventoryPage.jsx'
import ReportsPage from '../src/pages/dealer/ReportsPage.jsx'
import SalesPage from '../src/pages/dealer/SalesPage.jsx'
import StoreProvider from '../src/store/Store.jsx'
import { ApiError, api, api_blob, post } from '../src/lib/api.js'
import { today } from '../src/lib/dates.js'
import { millions } from '../src/lib/format.js'

vi.mock('../src/lib/api.js', async (original) => ({
  ...(await original()),
  api: vi.fn(),
  api_blob: vi.fn(),
  post: vi.fn(),
}))
vi.mock('../src/components/AppShell.jsx', () => ({ default: ({ children }) => children }))
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}

const car = {
  id: 'k1',
  code: 'S-001',
  make: 'Toyota',
  model: 'Aqua',
  year: 2020,
  chassis: 'NHP10-1',
  imported: true,
  status: 'In stock',
  supplier: 'Seller',
  supplier_owed: 0,
  acquired: '2026-01-05',
  asking: 4600000,
  costs: { purchase: 4000000 },
  landed: 4000000,
  profit: 600000,
  foreign: null,
  rate_source: '',
  rate_date: null,
  photos: [],
}
const customer = { id: 'p1', name: 'A. Khan', phone: '0300 1234567', email: '', city: '' }
const month = today.slice(0, 7)
let records
let answer

beforeEach(() => {
  records = {
    stock: [car],
    customers: [customer],
    sales: [],
    bills: [],
    months: {},
    position: { receivable: 0, payable: 0, stock: 0 },
  }
  answer = () => ({})
  api.mockImplementation(async (method, path, body) =>
    path === 'dealer/records/' ? records : answer(method, path, body),
  )
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const open = (page, path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider area="dealer">{page}</StoreProvider>
    </MemoryRouter>,
  )
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))
const changes = () => api.mock.calls.filter(([method]) => method !== 'GET')

test('T-WEB-40 an empty showroom opens the form from its own page', async () => {
  records.stock = []
  open(<InventoryPage />, '/dealer/inventory')
  fireEvent.click(await screen.findByRole('link', { name: 'Add car' }))
  expect(await screen.findByLabelText('Chassis number')).toBeTruthy()
})

const fill = () => {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Local' }))
  type('Company', 'Suzuki')
  type('Model', 'Alto')
  type('Year', '2022')
  type('Supplier or seller', 'Private seller')
  type('Purchase price, PKR', '2,150,000')
  type('Asking price, PKR', '2400000')
}

test('T-WEB-39 a car is added with plain numbers', async () => {
  answer = () => ({ ...car, id: 'k2', code: 'S-002' })
  open(<InventoryPage />, '/dealer/inventory?new=1')
  await screen.findByLabelText('Chassis number')
  fill()
  type('Chassis number', 'HA36S-200')
  press('Add to stock')
  expect(await screen.findByText('Car added to stock')).toBeTruthy()
  expect(changes()[0].slice(0, 2)).toEqual(['POST', 'dealer/inventory/'])
  expect(changes()[0][2]).toMatchObject({
    imported: false,
    chassis: 'HA36S-200',
    acquired: today,
    purchase: 2150000,
    asking: 2400000,
    supplier_owed: 0,
    status: 'In stock',
  })
})

test('T-WEB-78 a repeated chassis number is stopped', async () => {
  open(<InventoryPage />, '/dealer/inventory?new=1')
  await screen.findByLabelText('Chassis number')
  fill()
  type('Chassis number', 'nhp10-1')
  press('Add to stock')
  expect(screen.getByText('Already in stock as S-001')).toBeTruthy()
  expect(changes()).toEqual([])
})

test('T-WEB-79 sold cars are hidden until they are asked for', async () => {
  records.stock = [car, { ...car, id: 'k2', code: 'S-002', model: 'Vitz', status: 'Sold' }]
  open(<InventoryPage />, '/dealer/inventory')
  expect(await screen.findByText('1 car unsold, PKR 4.00m at cost')).toBeTruthy()
  expect(screen.queryByText('Toyota Vitz 2020')).toBeNull()
  type('Status', 'Sold')
  expect(screen.getByText('Toyota Vitz 2020')).toBeTruthy()
  expect(screen.queryByText('Toyota Aqua 2020')).toBeNull()
})

test('T-WEB-41 landed cost adds up while typing and is sent in parts', async () => {
  answer = () => ({ ...car, landed: 3382500 })
  open(<ImportCostsPage />)
  await screen.findByLabelText('Price')
  type('Currency', 'JPY')
  type('Price', '1,550,000')
  type('PKR for 1 JPY', '1.95')
  type('Freight', '360000')
  expect(screen.getByText('PKR 3,382,500')).toBeTruthy()
  press('Save landed cost')
  await screen.findByText('Landed cost saved: PKR 3,382,500')
  expect(changes()[0][2]).toMatchObject({
    price: 1550000,
    currency: 'JPY',
    rate: '1.95',
    charges: { freight: 360000, duty: 0 },
    rate_source: 'Entered by hand',
    rate_date: null,
  })
})

test('T-WEB-42 a named rate source is required when chosen', async () => {
  open(<ImportCostsPage />)
  await screen.findByLabelText('Price')
  press('A named source')
  press('Save landed cost')
  expect(screen.getByText(/Name the source/)).toBeTruthy()
  expect(changes()).toEqual([])
})

test('T-WEB-80 an estimate shows the expected loss and is not saved', async () => {
  open(<ImportCostsPage />, '/?estimate=1')
  await screen.findByLabelText('Price')
  type('Currency', 'PKR')
  type('Price', '3000000')
  type('Customs duty', '500000')
  type('Price you could sell it for (optional)', '3250000')
  expect(screen.getByText('PKR 3,500,000')).toBeTruthy()
  expect(screen.getByText('Expected loss').nextSibling.textContent).toBe('PKR 0.25m')
  expect(screen.queryByRole('button', { name: 'Save landed cost' })).toBeNull()
})

test('T-WEB-81 a local car has no import costs', async () => {
  records.stock = [{ ...car, id: 'k2', imported: false }]
  open(<ImportCostsPage />, '/?car=k2')
  expect(await screen.findByText(/No imported cars in stock/)).toBeTruthy()
  expect(screen.getByText(/That car is local/)).toBeTruthy()
})

test('T-WEB-82 an imported car leads to its import costs', async () => {
  open(<InventoryPage />, '/dealer/inventory')
  fireEvent.click(await screen.findByRole('button', { name: 'Toyota Aqua 2020' }))
  expect(screen.getByRole('button', { name: 'Import costs' })).toBeTruthy()
})

test('T-WEB-84 an unpaid bill is counted and can be marked as paid', async () => {
  const bill = { id: 'b1', category: 'Rent', amount: 250000, date: today, note: 'Rent', car: null }
  records.bills = [{ ...bill, paid: false }]
  open(<BillsPage />)
  expect(await screen.findByText('1 bill unpaid, PKR 250,000')).toBeTruthy()
  answer = () => {
    records.bills = [{ ...bill, paid: true }]
    return records.bills[0]
  }
  press('Mark as paid')
  expect(await screen.findByText('Every bill is paid')).toBeTruthy()
  expect(changes()[0]).toEqual(['PATCH', 'dealer/expenses/b1/', { paid: true }])
})

test('T-WEB-85 a car with showroom expenses cannot be deleted', async () => {
  records.bills = [
    {
      id: 'b1',
      category: 'Repairs',
      amount: 20000,
      date: today,
      note: 'Tyres',
      car: 'k1',
      paid: true,
    },
  ]
  open(<InventoryPage />, '/dealer/inventory')
  fireEvent.click(await screen.findByRole('button', { name: 'Toyota Aqua 2020' }))
  expect(screen.getByText('PKR 0.02m')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
})

test('T-WEB-43 a deposit above the price is stopped', async () => {
  open(<SalesPage />, '/?new=1&car=k1')
  await screen.findByLabelText('Paid now, PKR')
  type('Customer', 'p1')
  type('Paid now, PKR', '4600001')
  press('Save sale')
  expect(screen.getByText('The deposit cannot be more than the price')).toBeTruthy()
  expect(changes()).toEqual([])
})

test('T-WEB-44 a new customer travels with the sale, and errors reach the field', async () => {
  answer = () => {
    throw new ApiError('Check the marked fields', { fields: { phone: 'Enter a phone number' } })
  }
  open(<SalesPage />, '/?new=1&car=k1')
  await screen.findByLabelText('Customer')
  type('Customer', 'new')
  type('Name', 'S. Malik')
  type('Phone', '0300 7654321')
  press('Save sale')
  expect(await screen.findByText('Enter a phone number')).toBeTruthy()
  expect(changes()[0][2]).toMatchObject({
    car: 'k1',
    price: 4600000,
    deposit: 0,
    new_customer: { name: 'S. Malik', phone: '0300 7654321' },
  })
})

const sale = {
  id: 'a1',
  code: 'A-001',
  car: 'k1',
  customer: 'p1',
  price: 4600000,
  date: '2026-02-10',
  payments: [{ id: 'q1', date: '2026-02-10', amount: 1000000, method: 'Cash' }],
  paid: 1000000,
  balance: 3600000,
  cost: 4000000,
  linked: 0,
  profit: 600000,
}

test('T-WEB-89 a payment above the balance is stopped, the balance is accepted', async () => {
  records.sales = [sale]
  open(<SalesPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Toyota Aqua 2020' }))
  type('Amount in PKR', '3600001')
  press('Save payment')
  expect(screen.getByText('Only PKR 3,600,000 is left to pay')).toBeTruthy()
  expect(changes()).toEqual([])
  press('Full balance')
  press('Save payment')
  expect(await screen.findByText('Payment of PKR 3,600,000 saved')).toBeTruthy()
  expect(changes()[0].slice(0, 2)).toEqual(['POST', 'dealer/sales/a1/payments/'])
  expect(changes()[0][2]).toMatchObject({ amount: 3600000, date: today })
})

test('T-WEB-90 the customer who owes money comes first and cannot be deleted', async () => {
  records.customers = [{ ...customer, id: 'p2', name: 'A. Ahmed' }, customer]
  records.sales = [sale]
  open(<CustomersPage />)
  expect(await screen.findByRole('heading', { name: 'A. Khan' })).toBeTruthy()
  expect(screen.getByText('Owes PKR 3.60m')).toBeTruthy()
  press('Edit')
  expect(screen.getByRole('button', { name: 'Save customer' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
})

test('T-WEB-45 reports show the figures of the server', async () => {
  records.months[month] = {
    income: 4500000,
    cost: 4000000,
    gross: 500000,
    spent: 700000,
    net: -200000,
    received: 1000000,
  }
  open(<ReportsPage />)
  const line = (await screen.findByText('Net profit')).parentElement
  expect(within(line).getByText('−PKR 200,000')).toBeTruthy()
})

test.each([
  [7425000, 'PKR 7.43m'],
  [-25000, '−PKR 0.03m'],
  [0, 'PKR 0.00m'],
])('T-WEB-46 shortens %s to %s', (value, text) => {
  expect(millions(value)).toBe(text)
})

test('T-WEB-91 the PDF of the chosen month is saved, and a failure is explained', async () => {
  const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  URL.createObjectURL = () => 'blob:report'
  URL.revokeObjectURL = () => {}
  api_blob.mockRejectedValueOnce(new ApiError('The server is not answering', {}))
  records.months['2026-02'] = { income: 1, cost: 0, gross: 1, spent: 0, net: 1, received: 0 }
  open(<ReportsPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Download PDF' }))
  expect(await screen.findByText('The server is not answering')).toBeTruthy()
  expect(save).not.toHaveBeenCalled()
  type('Month', '2026-02')
  api_blob.mockResolvedValueOnce(new Blob(['%PDF-']))
  press('Download PDF')
  await vi.waitFor(() => expect(save).toHaveBeenCalledOnce())
  expect(api_blob).toHaveBeenLastCalledWith('dealer/reports/2026/02/')
  expect(screen.queryByText('The server is not answering')).toBeNull()
})

test('T-WEB-47 found rates are checked by the user, then calculated by the server', async () => {
  const rates = {
    customs_duty: 35,
    additional_customs_duty: 0,
    regulatory_duty: 30,
    excise_duty: 2.5,
    sales_tax: 18,
    value_addition_tax: 3,
    income_tax: null,
  }
  post.mockImplementation(async (path) =>
    path === 'dealer/import-rates/'
      ? { rates, source: 'https://rates.example/a', date: today, note: '' }
      : { duty: 656500, taxes: 400377 },
  )
  open(<ImportCostsPage />, '/?estimate=1')
  await screen.findByLabelText('Price')
  type('Currency', 'PKR')
  type('Price', '1000000')
  press('Find duty and tax rates')
  type('Engine size in cc', '1000')
  press('Find rates')
  const income = await screen.findByLabelText('Advance income tax, %')
  expect(screen.getByText('Not found')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'rates.example' })).toBeTruthy()
  fireEvent.change(income, { target: { value: '6' } })
  press('Fill in duty and taxes')
  await vi.waitFor(() => expect(screen.getByLabelText('Customs duty').value).toBe('656500'))
  expect(post.mock.calls[1][1]).toMatchObject({
    purchase: 1000000,
    rates: { customs_duty: '35', income_tax: '6' },
  })
  expect(screen.getByLabelText('Source').value).toBe('https://rates.example/a')
  expect(screen.getByText('PKR 2,056,877')).toBeTruthy()
})

test('T-WEB-96 the market rate is filled in, and a failure leaves the field alone', async () => {
  open(<ImportCostsPage />, '/?estimate=1')
  await screen.findByLabelText('Price')
  type('Currency', 'JPY')
  answer = () => {
    throw new ApiError("Today's rate is not available. Enter it by hand", {})
  }
  type('PKR for 1 JPY', '1.90')
  press('Use today’s market rate')
  expect(await screen.findByText(/Enter it by hand/)).toBeTruthy()
  expect(screen.getByLabelText('PKR for 1 JPY').value).toBe('1.90')
  answer = () => ({ rate: 1.9457 })
  press('Use today’s market rate')
  await vi.waitFor(() => expect(screen.getByLabelText('PKR for 1 JPY').value).toBe('1.9457'))
  expect(screen.getByText(/Customs and your bank use their own rate/)).toBeTruthy()
})

test('T-WEB-97 a senseless engine size is stopped before the lookup', async () => {
  open(<ImportCostsPage />, '/?estimate=1')
  await screen.findByLabelText('Price')
  press('Find duty and tax rates')
  type('Engine size in cc', '49')
  press('Find rates')
  expect(screen.getByText('Enter the engine size, like 1300')).toBeTruthy()
  expect(post).not.toHaveBeenCalled()
})
