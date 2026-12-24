import { expect, type Locator, type Page, test } from '@playwright/test'

function day(page: Page, date: string): Locator {
  return page.locator(`[data-testid="calendar-svg"] g[data-date="${date}"]`)
}

async function center(loc: Locator): Promise<{ x: number; y: number }> {
  await loc.scrollIntoViewIfNeeded()
  const box = await loc.boundingBox()
  if (!box) throw new Error('no bounding box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function drag(page: Page, from: string, to: string) {
  const a = await center(day(page, from))
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  const b = await center(day(page, to))
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 })
  await page.mouse.move(b.x, b.y, { steps: 4 })
  await page.mouse.up()
}

const noSelection = (page: Page) => page.evaluate<string>('window.getSelection()?.toString() ?? ""')

test('dragging across empty December days creates a phase and focuses its name', async ({
  page,
}) => {
  await page.goto('./')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
  const before = await page.getByLabel('Phase name').count()
  await drag(page, '2026-12-10', '2026-12-12')
  await expect(page.getByLabel('Phase name')).toHaveCount(before + 1)
  const row = page.locator('[data-phase-row]').last()
  await expect(row.getByLabel(/^Start of/)).toHaveValue('2026-12-10')
  await expect(row.getByLabel(/^End of/)).toHaveValue('2026-12-12')
  await expect(row.locator('input[type="text"]')).toBeFocused()
  expect(await noSelection(page)).toBe('')
})

test('dragging the last day of Discovery two days later moves its end', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
  await drag(page, '2026-09-25', '2026-09-27')
  await expect(page.getByLabel(/^End of Discovery/)).toHaveValue('2026-09-27')
  expect(await noSelection(page)).toBe('')
})

test('dragging the middle of Design three days later shifts both dates', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
  await expect(page.getByLabel(/^Start of Design/)).toHaveValue('2026-09-26')
  await drag(page, '2026-10-02', '2026-10-05')
  await expect(page.getByLabel(/^Start of Design/)).toHaveValue('2026-09-29')
  await expect(page.getByLabel(/^End of Design/)).toHaveValue('2026-10-13')
  expect(await noSelection(page)).toBe('')
})

test('a click on a phase day changes nothing', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
  const values = async () => {
    const inputs = page.locator('[data-phase-row] input')
    const out: string[] = []
    for (let i = 0; i < (await inputs.count()); i++) out.push(await inputs.nth(i).inputValue())
    return out
  }
  const before = await values()
  const c = await center(day(page, '2026-09-18'))
  await page.mouse.click(c.x, c.y)
  const e = await center(day(page, '2026-12-20'))
  await page.mouse.click(e.x, e.y)
  expect(await values()).toEqual(before)
  expect(await noSelection(page)).toBe('')
})

test('exporting after a drag works and the live SVG has no omit elements', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
  await drag(page, '2026-12-10', '2026-12-12')
  await expect(page.locator('[data-testid="calendar-svg"] [data-export="omit"]')).toHaveCount(0)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export as PNG' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/\.png$/)
  await expect(page.locator('[data-testid="calendar-svg"] [data-export="omit"]')).toHaveCount(0)
})
