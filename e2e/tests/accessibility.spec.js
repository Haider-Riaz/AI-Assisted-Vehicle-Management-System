import AxeBuilder from '@axe-core/playwright'
import { add_car, add_stock, day, expect, press, send, sign_up, test } from '../helpers.js'

// wait for entrance animations
async function check(page, name) {
  await expect(page.getByRole('heading').first()).toBeVisible()
  await page.waitForTimeout(1200)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const found = violations.map(
    ({ id, nodes }) => `${id}: ${nodes[0].target} ${nodes[0].failureSummary}`,
  )
  expect.soft(found, name).toEqual([])
}

for (const scheme of ['light', 'dark']) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme })

    test(`T-E2E-40 public pages, ${scheme}`, async ({ page }) => {
      for (const path of ['/login', '/signup', '/forgot']) {
        await page.goto(path)
        await check(page, path)
      }
    })

    test(`T-E2E-41 personal pages, ${scheme}`, async ({ page }) => {
      test.setTimeout(120_000)
      await sign_up(page, 'personal')
      const { id: car } = await add_car(page)
      const cost = { car, category: 'Fuel', amount: 7200, date: day(-3), note: '27 litres' }
      await send(page, 'personal/expenses', cost)
      const plan = { car, title: 'Oil change', type: 'Service', date: day(3) }
      await send(page, 'personal/reminders', plan)
      for (const path of ['', '/vehicles', '/expenses', '/reminders', '/documents', '/profile']) {
        await page.goto(`/personal${path}`)
        await check(page, path)
      }
      await page.goto('/personal/expenses?new=1')
      await check(page, 'expense form')
    })

    test(`T-E2E-42 dealership pages, ${scheme}`, async ({ page }) => {
      test.setTimeout(120_000)
      await sign_up(page, 'dealer')
      const { id: car } = await add_stock(page)
      await add_stock(page, { chassis: 'SECOND-01', imported: true })
      const new_customer = { name: 'A. Khan', phone: '0300 1234567' }
      await send(page, 'dealer/sales', { car, date: day(0), price: 4500000, new_customer })
      for (const path of [
        ...['', '/inventory', '/import-costs', '/sales', '/customers', '/expenses'],
        ...['/reports', '/profile'],
      ]) {
        await page.goto(`/dealer${path}`)
        await check(page, path)
      }
      if (await page.getByRole('button', { name: 'Ask', exact: true }).isVisible())
        await press(page, 'Ask')
      else await press(page, 'Open assistant')
      await check(page, 'assistant')
    })
  })
}
