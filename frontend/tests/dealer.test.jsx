import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import InventoryPage from '../src/pages/dealer/InventoryPage.jsx'
import StoreProvider from '../src/store/Store.jsx'
import { api } from '../src/lib/api.js'
import { today } from '../src/lib/dates.js'

vi.mock('../src/lib/api.js', async (original) => ({
  ...(await original()),
  api: vi.fn(),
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
let records
let answer

beforeEach(() => {
  records = { stock: [car] }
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
