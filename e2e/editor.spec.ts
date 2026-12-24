import { expect, test } from '@playwright/test'

test('adding a phase updates the preview', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()

  // delete everything so the preview is empty
  const remove = page.getByRole('button', { name: /^Delete (phase|milestone) / })
  while ((await remove.count()) > 0) await remove.first().click()
  await expect(page.getByText('Add a phase to see the preview')).toBeVisible()
  await expect(page.getByTestId('calendar-svg')).toHaveCount(0)

  await page.getByRole('button', { name: 'Add phase' }).click()
  await page.getByLabel('Phase name').first().fill('Kickoff')
  await page
    .getByLabel(/^Start of/)
    .first()
    .fill('2026-09-14')
  await page
    .getByLabel(/^End of/)
    .first()
    .fill('2026-09-25')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
})

test('title edits persist across a reload', async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('Title').fill('Launch plan')
  await expect(page.getByTestId('calendar-svg')).toHaveAttribute('aria-label', 'Launch plan')
  await page.waitForTimeout(700)
  await page.reload()
  await expect(page.getByLabel('Title')).toHaveValue('Launch plan')
})

test('date inputs are wide enough to show a full date at 1280px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('./')
  const start = page.getByLabel(/^Start of/).first()
  const box = await start.boundingBox()
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(120)
  const overflow = await start.evaluate((el) => el.scrollWidth > el.clientWidth)
  expect(overflow).toBe(false)
})

test('the French flag switches the UI and calendar to French, and survives a reload', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Français' }).click()
  await expect(page.getByRole('button', { name: 'Français' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Ajouter une phase' })).toBeVisible()
  await expect(page.getByTestId('calendar-svg')).toContainText('Septembre 2026')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')

  // autosave is debounced; reloading right away must still keep the language (pagehide flush)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Ajouter une phase' })).toBeVisible()
  await expect(page.getByTestId('calendar-svg')).toContainText('Septembre 2026')
})
