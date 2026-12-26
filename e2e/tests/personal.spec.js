import { add_car, day, expect, fill, press, sign_up, test } from '../helpers.js'

const receipt = {
  name: 'receipt.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
}

test('T-E2E-10 a service with a receipt restarts the reminder', async ({ page }) => {
  await sign_up(page, 'personal')
  const form = page.locator('dialog[open]')
  await page.getByRole('link', { name: 'Add car' }).click()
  await fill(form, {
    Company: 'Honda',
    Model: 'Civic',
    Year: '2019',
    'Mileage in km': '82000',
    'Registration number': 'lea 4271',
  })
  await press(form, 'Add car')
  await expect(page.getByText('Car added')).toBeVisible()

  await page.goto('/personal/reminders')
  await press(page, 'Set reminder')
  await form.getByLabel('Reminder').fill('Oil change')
  await form.getByLabel('Due on').fill(day(5))
  await form.getByLabel('Repeat every, in months').fill('3')
  await press(form, 'Save reminder')
  await expect(page.getByText('Reminder set')).toBeVisible()

  await page.goto('/personal/expenses?new=1')
  await form.getByLabel('Category').selectOption('Service')
  await form.getByLabel('Amount in PKR').fill('14,800')
  await form.getByLabel('What was it for?').fill('Oil and filter')
  await form.locator('input[type=file]').setInputFiles(receipt)
  await press(form, 'Save expense')
  await expect(page.getByText('“Oil change” reset')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'View receipt for Oil and filter' })).toBeVisible()
  const opened = page.waitForEvent('popup')
  await press(page, 'View receipt for Oil and filter')
  await opened
})

test('T-E2E-11 two people never see each other', async ({ browser }) => {
  const [first, second] = await Promise.all([browser.newContext(), browser.newContext()])
  const [one, two] = [await first.newPage(), await second.newPage()]
  await sign_up(one, 'personal')
  await add_car(one)
  await sign_up(two, 'personal')
  await two.goto('/personal/vehicles')
  await expect(two.getByText('Add your first car')).toBeVisible()
  await one.goto('/personal/vehicles')
  await expect(one.getByText('LEA 4271').first()).toBeVisible()
  await Promise.all([first.close(), second.close()])
})

test('T-E2E-12 a lost connection is explained and nothing typed is lost', async ({ page }) => {
  await sign_up(page, 'personal')
  await add_car(page)
  await page.goto('/personal/expenses?new=1')
  const form = page.locator('dialog[open]')
  await form.getByLabel('Amount in PKR').fill('500')
  await form.getByLabel('What was it for?').fill('Car wash')
  await page.context().setOffline(true)
  await press(form, 'Save expense')
  await expect(form.getByText(/not answering/)).toBeVisible()
  await expect(form.getByLabel('What was it for?')).toHaveValue('Car wash')
  await page.context().setOffline(false)
  await press(form, 'Save expense')
  await expect(page.getByText('Expense saved')).toBeVisible()
})
