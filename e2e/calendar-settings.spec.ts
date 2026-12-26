import { expect, test } from '@playwright/test'

test('months per row, range, highlighter, export, persistence and sync', async ({ context }) => {
  const page = await context.newPage()
  await page.goto('./')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()

  await page.getByLabel('Months per row').selectOption('3')
  await page.getByLabel('Show from', { exact: true }).selectOption('1')
  await page.getByLabel('Show until', { exact: true }).selectOption('12')
  await expect(page.locator('[data-month-header]')).toHaveCount(12)
  const xs = await page
    .locator('[data-month-card]')
    .evaluateAll((els) =>
      els.map((e) => /translate\(\s*([-\d.]+)/.exec(e.getAttribute('transform') ?? '')?.[1]),
    )
  expect(new Set(xs).size).toBe(3)

  await page.getByLabel('Day style').selectOption('highlighter')
  await expect(page.locator('[data-band]').first()).toBeAttached()

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export as PNG' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/\.png$/)

  await page.reload()
  await expect(page.getByLabel('Months per row')).toHaveValue('3')
  await expect(page.getByLabel('Day style')).toHaveValue('highlighter')
  await expect(page.getByLabel('Show from', { exact: true })).toHaveValue('1')
  await expect(page.getByLabel('Show until', { exact: true })).toHaveValue('12')

  const other = await context.newPage()
  await other.goto('./')
  await expect(other.getByLabel('Months per row')).toHaveValue('3')
  await page.getByLabel('Months per row').selectOption('5')
  await expect(other.getByLabel('Months per row')).toHaveValue('5')
})
