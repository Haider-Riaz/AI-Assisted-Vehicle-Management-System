import { add_car, expect, sign_up, test } from '../helpers.js'

const pages = {
  personal: ['', '/vehicles', '/expenses', '/reminders', '/documents', '/profile'],
  dealer: [
    ...['', '/inventory', '/import-costs?estimate=1', '/sales', '/customers'],
    ...['/expenses', '/reports', '/profile'],
  ],
}

for (const role of ['personal', 'dealer'])
  test(`T-E2E-30 no page of the ${role} profile scrolls sideways`, async ({ page }) => {
    await sign_up(page, role)
    if (role === 'personal') await add_car(page)
    for (const path of pages[role]) {
      await page.goto(`/${role}${path}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const fits = () => document.documentElement.scrollWidth <= window.innerWidth
      expect(await page.evaluate(fits), path).toBe(true)
    }
  })

test('T-E2E-31 the app can be installed and explains when it is offline', async ({ page }) => {
  await page.goto('/login')
  await page.evaluate(() => navigator.serviceWorker.ready)
  const details = await (await page.request.get('/manifest.webmanifest')).json()
  for (const { src } of details.icons) expect((await page.request.get(src)).ok()).toBe(true)
  await page.context().setOffline(true)
  await page.goto('/personal')
  await expect(page.getByText('You are offline')).toBeVisible()
  const kept = await page.evaluate(async () => {
    const names = await caches.keys()
    const lists = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()))
    return lists.flat().map((request) => new URL(request.url).pathname)
  })
  expect(kept.sort()).toEqual(['/favicon.svg', '/offline.css', '/offline.html'])
  await page.context().setOffline(false)
  await page.getByRole('link', { name: 'Try again' }).click()
  await page.waitForURL('**/login')
})
