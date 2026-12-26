import { emailed_link, expect, fill, password, press, sign_in, sign_up, test } from '../helpers.js'

test('T-E2E-01 sign up, sign out and back in', async ({ page, context }) => {
  const email = await sign_up(page, 'personal')
  await expect(page.getByText('Add your first car')).toBeVisible()
  expect(await page.evaluate(() => document.cookie)).toBe('')
  await press(page, 'Sign out')
  await page.waitForURL('**/login')
  await page.goto('/personal/expenses')
  await page.waitForURL('**/login')
  await sign_in(page, email)
  await page.waitForURL('**/personal')
  await context.clearCookies({ name: 'access' })
  await page.reload()
  await expect(page.getByText('Add your first car')).toBeVisible()
})

test('T-E2E-02 reset a password, then get locked out by wrong ones', async ({ page }) => {
  const email = await sign_up(page, 'dealer')
  await press(page, 'Sign out')
  await page.getByRole('link', { name: 'Forgot your password?' }).click()
  await fill(page, { Email: email })
  await press(page, 'Send link')
  await expect(page.getByText('Check your email')).toBeVisible()
  await page.goto(await emailed_link(email, 'reset'))
  await fill(page, { 'New password': 'Brand-New-Pass-9' })
  await press(page, 'Save password')
  await expect(page.getByText('Password changed')).toBeVisible()
  await sign_in(page, email)
  await expect(page.getByText('The email or password is wrong')).toBeVisible()
  for (let count = 0; count < 4; count++) {
    const reply = page.waitForResponse('**/login/')
    await sign_in(page, email, `wrong-${count}`)
    await reply
  }
  await expect(page.getByText(/Wait 15 minutes/)).toBeVisible()
})

test('T-E2E-03 one account holds both profiles and can move to a new email', async ({ page }) => {
  await sign_up(page, 'personal')
  await page.goto('/personal/profile')
  await press(page, 'Add a dealership profile')
  await fill(page, { 'Showroom name': 'Second Motors' })
  await press(page, 'Add a dealership profile')
  await page.waitForURL('**/dealer')
  await press(page, 'Switch to personal owner')
  await page.waitForURL('**/personal')
  await page.goto('/personal/profile')
  const moved = `moved-${Date.now()}@example.com`
  await press(page, 'Change email')
  await fill(page, { 'New email': moved, 'Current password': password })
  await press(page, 'Send link')
  await expect(page.getByText('We sent a link to')).toBeVisible()
  await page.goto(await emailed_link(moved, 'email'))
  await fill(page, { Password: password })
  await press(page, 'Confirm and sign in')
  await page.waitForURL('**/personal')
  await page.goto('/personal/profile')
  await expect(page.getByText(moved)).toBeVisible()
})

test('T-E2E-04 each role stays on its own pages', async ({ page }) => {
  await sign_up(page, 'personal')
  await page.goto('/dealer/sales')
  await page.waitForURL('**/personal')
})

test('T-E2E-43 signing in works with the keyboard alone', async ({ page }) => {
  const email = await sign_up(page, 'personal')
  await press(page, 'Sign out')
  await page.waitForURL('**/login')
  await page.getByLabel('Email').focus()
  await page.keyboard.type(email)
  while (!(await page.getByLabel('Password', { exact: true }).evaluate((e) => e.matches(':focus'))))
    await page.keyboard.press('Tab')
  await page.keyboard.type(password)
  await page.keyboard.press('Enter')
  await page.waitForURL('**/personal')
  await page.keyboard.press('Tab')
  const outline = await page.evaluate(
    () => getComputedStyle(document.activeElement).outlineStyle !== 'none',
  )
  expect(outline).toBe(true)
})
