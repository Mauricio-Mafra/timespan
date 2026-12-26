import { expect, test } from '@playwright/test'

test('shows the app title', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Timespan' })).toBeVisible()
})

test('the header stays at the top while the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 })
  await page.goto('./')
  const header = page.locator('.app-header')
  await page.mouse.wheel(0, 1500)
  await expect
    .poll(() => page.evaluate(() => (globalThis as unknown as { scrollY: number }).scrollY))
    .toBeGreaterThan(0)
  const h = await header.boundingBox()
  expect(h?.y).toBe(0)
  const preview = await page.locator('.pane-preview').boundingBox()
  expect(preview?.y ?? 0).toBeGreaterThanOrEqual((h?.y ?? 0) + (h?.height ?? 0))
})
