import { readdirSync, readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { expect, test as base } from '@playwright/test'

export const password = 'Karachi-Road-2026'
const mail_folder = new URL('.mail/', import.meta.url)

export const day = (number) =>
  new Date(Date.now() + 5 * 3600e3 + number * 864e5).toISOString().slice(0, 10)

// newest link sent to an address
export async function emailed_link(address, page) {
  const pattern = new RegExp(`http://localhost:8001/${page}#\\S+`)
  let link
  await expect
    .poll(() => {
      const files = readdirSync(mail_folder).sort().reverse()
      const texts = files.map((name) => readFileSync(new URL(name, mail_folder), 'utf8'))
      link = texts.find((text) => text.includes(`To: ${address}`) && pattern.test(text))
      return Boolean(link)
    })
    .toBe(true)
  return link.match(pattern)[0]
}

export const press = (place, name) =>
  place.getByRole('button', { name, exact: true }).first().click()

export async function fill(place, values) {
  for (const [label, value] of Object.entries(values))
    await place.getByLabel(label, { exact: true }).fill(value)
}

export async function sign_up(page, role) {
  const email = `${role}-${randomUUID().slice(0, 8)}@example.com`
  await page.goto('/signup')
  if (role === 'dealer') {
    await press(page, 'Dealership')
    await fill(page, { 'Showroom name': 'Sample Motors' })
  }
  await fill(page, { 'Your name': 'Test Person', Email: email, Password: password })
  await press(page, 'Create account')
  await expect(page.getByText('Check your email')).toBeVisible()
  await page.goto(await emailed_link(email, 'verify'))
  await fill(page, { Password: password })
  await press(page, 'Confirm and sign in')
  await page.waitForURL(`**/${role}`)
  return email
}

export async function sign_in(page, email, word = password) {
  await fill(page, { Email: email, Password: word })
  await press(page, 'Sign in')
}

// quick records for tests about something else
export const send = (page, path, data) =>
  page.evaluate(
    async ([address, body]) => {
      const { csrf } = await (await fetch('/api/auth/session/')).json()
      const reply = await fetch(`/api/${address}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf },
        body: JSON.stringify(body),
      })
      if (!reply.ok) throw new Error(await reply.text())
      return reply.json()
    },
    [path, data],
  )

export const add_car = (page, values = {}) =>
  send(page, 'personal/vehicles', {
    make: 'Honda',
    model: 'Civic',
    year: 2019,
    plate: 'LEA 4271',
    mileage: 82000,
    fuel: 'Petrol',
    ownership: 'Owned',
    ...values,
  })

export const add_stock = (page, values = {}) =>
  send(page, 'dealer/inventory', {
    make: 'Toyota',
    model: 'Aqua',
    year: 2020,
    chassis: 'NHP10-1001',
    imported: false,
    status: 'In stock',
    supplier: 'Seller',
    acquired: day(-20),
    purchase: 4000000,
    asking: 4600000,
    ...values,
  })

// any script error or blocked resource fails the test
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems = []
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' && !/status of 4|ERR_INTERNET/.test(message.text()))
        problems.push(message.text())
    })
    await use(page)
    expect(problems).toEqual([])
  },
})
export { expect }
