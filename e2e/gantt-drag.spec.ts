import { expect, type Locator, type Page, test } from '@playwright/test'

const SVG = '[data-testid="gantt-svg"]'

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

async function openGantt(page: Page) {
  await page.goto('./')
  await page.getByRole('tab', { name: 'Gantt' }).click()
  await expect(page.getByTestId('gantt-svg')).toBeVisible()
}

/** Bars in row order: phases, each followed by its tasks. */
function bar(page: Page, label: string): Locator {
  return page
    .locator(`${SVG} g:has(> text[data-label-for])`)
    .filter({ hasText: label })
    .first()
    .locator('rect[data-row-id]')
}

async function box(loc: Locator) {
  await loc.scrollIntoViewIfNeeded()
  const b = await loc.boundingBox()
  if (!b) throw new Error('no bounding box')
  return b
}

async function dragBy(page: Page, from: { x: number; y: number }, dx: number) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + dx / 2, from.y, { steps: 4 })
  await page.mouse.move(from.x + dx, from.y, { steps: 4 })
  await page.mouse.up()
}

/** Pixel width of one day: Development spans 35 days. */
async function dayPx(page: Page): Promise<number> {
  return (await box(bar(page, 'Development'))).width / 35
}

async function expandTasks(page: Page, phase: string) {
  await page.getByRole('button', { name: new RegExp(`^Tasks of ${phase}`) }).click()
}

const value = (page: Page, label: string) => page.getByLabel(label, { exact: true })

test('dragging the middle of Development moves it and its tasks', async ({ page }) => {
  await openGantt(page)
  await expandTasks(page, 'Development')
  const dw = await dayPx(page)
  const b = await box(bar(page, 'Development'))
  await dragBy(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, 3 * dw)
  await expect(value(page, 'Start of Development')).toHaveValue('2026-10-14')
  await expect(value(page, 'End of Development')).toHaveValue('2026-11-17')
  await expect(value(page, 'Start of Back end')).toHaveValue(addDays('2026-10-11', 3))
  await expect(value(page, 'End of Back end')).toHaveValue(addDays('2026-10-28', 3))
  await expect(value(page, 'Start of Front end')).toHaveValue(addDays('2026-10-29', 3))
  await expect(value(page, 'End of Parallel testing')).toHaveValue(addDays('2026-11-05', 3))
})

test('dragging the right edge of Discovery resizes only its end', async ({ page }) => {
  await openGantt(page)
  const dw = await dayPx(page)
  const b = await box(bar(page, 'Discovery'))
  await dragBy(page, { x: b.x + b.width - dw / 4, y: b.y + b.height / 2 }, 2 * dw)
  await expect(value(page, 'End of Discovery')).toHaveValue('2026-09-27')
  await expect(value(page, 'Start of Discovery')).toHaveValue('2026-09-14')
  await expect(value(page, 'Start of Design')).toHaveValue('2026-09-26')
})

test('dragging a task moves only that task', async ({ page }) => {
  await openGantt(page)
  await expandTasks(page, 'Development')
  const dw = await dayPx(page)
  const b = await box(bar(page, 'Back end'))
  // Back end spans 18 days, so its centre sits on a day boundary: nudge into a day
  await dragBy(page, { x: b.x + b.width / 2 + dw / 4, y: b.y + b.height / 2 }, 2 * dw)
  await expect(value(page, 'Start of Back end')).toHaveValue('2026-10-13')
  await expect(value(page, 'End of Back end')).toHaveValue('2026-10-30')
  await expect(value(page, 'Start of Front end')).toHaveValue('2026-10-29')
  await expect(value(page, 'Start of Development')).toHaveValue('2026-10-11')
})

test('dragging the left edge of a task resizes its start', async ({ page }) => {
  await openGantt(page)
  await expandTasks(page, 'Development')
  const dw = await dayPx(page)
  const b = await box(bar(page, 'Back end'))
  await dragBy(page, { x: b.x + dw / 4, y: b.y + b.height / 2 }, 2 * dw)
  await expect(value(page, 'Start of Back end')).toHaveValue('2026-10-13')
  await expect(value(page, 'End of Back end')).toHaveValue('2026-10-28')
})

test('dragging the MVP milestone changes its date', async ({ page }) => {
  await openGantt(page)
  const dw = await dayPx(page)
  const b = await box(page.locator(`${SVG} [data-milestone-id] path[data-milestone]`).first())
  await dragBy(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, 2 * dw)
  await expect(value(page, 'Date of MVP')).toHaveValue('2026-11-16')
})

test('a click on a bar changes nothing', async ({ page }) => {
  await openGantt(page)
  const b = await box(bar(page, 'Design'))
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  await expect(value(page, 'Start of Design')).toHaveValue('2026-09-26')
  await expect(value(page, 'End of Design')).toHaveValue('2026-10-10')
})

test('exporting after a drag works and the live SVG has no omit elements', async ({ page }) => {
  await openGantt(page)
  const dw = await dayPx(page)
  const b = await box(bar(page, 'Launch'))
  await dragBy(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, 2 * dw)
  await expect(page.locator(`${SVG} [data-export="omit"]:not([data-hit])`)).toHaveCount(0)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export as PNG' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/\.png$/)
  await expect(page.locator(`${SVG} [data-export="omit"]:not([data-hit])`)).toHaveCount(0)
})
