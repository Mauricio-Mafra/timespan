import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'

const MARKER = 'Roundtrip 42'

const fills = (page: Page) =>
  page
    .getByTestId('calendar-svg')
    .evaluate((svg) =>
      [...svg.querySelectorAll('[data-date]')].map((g) => [
        g.getAttribute('data-date'),
        [...g.querySelectorAll('[data-fill]')].map((r) => r.getAttribute('data-fill')),
      ]),
    )

test('downloads the schedule as JSON and reopens it after deleting', async ({ page }) => {
  page.on('dialog', (d) => d.accept())
  await page.goto('./')
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Sample project')
  await page.getByLabel('Title', { exact: true }).fill(MARKER)
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
  const original = await fills(page)
  expect(original.some(([, f]) => (f as string[]).length > 0)).toBe(true)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download JSON' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('roundtrip-42-schedule.json')
  const path = (await download.path()) as string
  const exported = JSON.parse(readFileSync(path, 'utf8'))
  expect(exported.title).toBe(MARKER)
  expect(exported).not.toHaveProperty('locale')

  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  // Deleting the last schedule leaves a fresh one behind.
  await expect(page.locator('.schedule-item')).toHaveCount(1)

  await page.getByLabel('Open JSON').setInputFiles(path)
  await expect(page.locator('.schedule-item')).toHaveCount(2)
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(MARKER)
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
  expect(await fills(page)).toEqual(original)
})
