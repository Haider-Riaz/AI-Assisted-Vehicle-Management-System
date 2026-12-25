import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import LandedSteps from '../src/charts/LandedSteps.jsx'
import { today } from '../src/lib/dates.js'
import { stock_view, total } from '../src/store/ledger.js'

const car = {
  id: 's1',
  make: 'Toyota',
  model: 'Aqua',
  year: 2020,
  imported: true,
  acquired: today,
  costs: { duty: 1850000, purchase: 3022500, freight: 360000 },
  landed: 5232500,
  asking: 6000000,
  profit: 767500,
}

afterEach(cleanup)

test('T-WEB-37 the parts of the cost keep their order and add up', () => {
  const { name, parts, days } = stock_view(car)
  expect([name, days]).toEqual(['Toyota Aqua 2020', 0])
  expect(parts.map((part) => part.label)).toEqual(['Purchase price', 'Freight', 'Customs duty'])
  expect(total(parts)).toBe(car.landed)
})

test.each([
  ['Expected profit', 6000000, 767500, 'PKR 0.77m'],
  ['Expected loss', 5000000, -232500, 'PKR 0.23m'],
])('T-WEB-38 the cost chart shows the %s', (label, asking, profit, text) => {
  render(<LandedSteps car={stock_view({ ...car, asking, profit })} />)
  expect(screen.getByText('Landed cost').nextSibling.textContent).toBe('PKR 5.23m')
  expect(screen.getByText(label).nextSibling.textContent).toBe(text)
})
