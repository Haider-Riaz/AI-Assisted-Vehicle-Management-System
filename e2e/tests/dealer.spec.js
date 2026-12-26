import { readFileSync } from 'node:fs'
import { add_stock, day, expect, fill, press, send, sign_up, test } from '../helpers.js'

test('T-E2E-20 from import to sale, payment and report', async ({ page }) => {
  await sign_up(page, 'dealer')
  const form = page.locator('dialog[open]')
  await page.goto('/dealer/inventory?new=1')
  await press(form, 'Imported')
  await fill(form, {
    Company: 'Toyota',
    Model: 'Prius',
    Year: '2021',
    'Chassis number': 'ZVW51-0001',
    'Supplier or seller': 'Kobe Auto',
    'Bought on': day(-10),
    'Purchase price, PKR': '3000000',
    'Asking price, PKR': '7900000',
  })
  await press(form, 'Save and enter import costs')
  await page.waitForURL('**/import-costs?car=**')
  await page.getByLabel('Currency').selectOption('JPY')
  await fill(page, {
    Price: '1700000',
    'PKR for 1 JPY': '1.95',
    Freight: '380000',
    'Customs duty': '2100000',
    Taxes: '1260000',
  })
  await press(page, 'Save landed cost')
  await expect(page.getByText('Landed cost saved: PKR 7,055,000')).toBeVisible()

  await page.goto('/dealer/inventory')
  await press(page, 'Toyota Prius 2021')
  await press(form, 'Record sale')
  await form.getByLabel('Customer').selectOption('new')
  await fill(form, { Name: 'A. Khan', Phone: '0300 1234567', 'Paid now, PKR': '5000000' })
  await press(form, 'Save sale')
  await expect(page.getByText('PKR 2.90m still to be paid')).toBeVisible()
  await press(page, 'Toyota Prius 2021')
  await fill(form, { 'Amount in PKR': '2900001' })
  await press(form, 'Save payment')
  await expect(form.getByText('Only PKR 2,900,000 is left')).toBeVisible()
  await fill(form, { 'Amount in PKR': '2900000' })
  await press(form, 'Save payment')
  await expect(page.getByText('Payment of PKR 2,900,000 saved')).toBeVisible()

  await page.goto('/dealer/reports')
  await expect(page.getByText('PKR 845,000').first()).toBeVisible()
  const wait = page.waitForEvent('download')
  await press(page, 'Download PDF')
  const file = await (await wait).path()
  expect(readFileSync(file).subarray(0, 5).toString()).toBe('%PDF-')
})

test('T-E2E-21 a car can be sold only once at the same moment', async ({ page }) => {
  await sign_up(page, 'dealer')
  const car = await add_stock(page)
  const codes = await page.evaluate(
    async ([id, date]) => {
      const { csrf } = await (await fetch('/api/auth/session/')).json()
      const sell = async () => {
        const reply = await fetch('/api/dealer/sales/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf },
          body: JSON.stringify({
            ...{ car: id, date, price: 100 },
            new_customer: { name: 'A', phone: '0300 1234567' },
          }),
        })
        return reply.status
      }
      return (await Promise.all([1, 2, 3, 4, 5].map(sell))).sort()
    },
    [car.id, day(0)],
  )
  expect(codes).toEqual([201, 400, 400, 400, 400])
})

test('T-E2E-22 the assistant asks for consent and brings real names back', async ({ page }) => {
  await sign_up(page, 'dealer')
  const car = await add_stock(page)
  await send(page, 'dealer/sales', {
    ...{ car: car.id, date: day(0), price: 4500000 },
    new_customer: { name: 'Ayesha Khan', phone: '0300 1234567' },
  })
  await press(page, 'Open assistant')
  await expect(page.getByText('Before you ask')).toBeVisible()
  await press(page, 'Agree and continue')
  await press(page, 'Who still owes me money?')
  await expect(page.getByText('Ayesha Khan is in your records.')).toBeVisible()
})
