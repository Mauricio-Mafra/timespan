import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

function slug(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

test('exports the calendar as PNG', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('calendar-svg')).toBeVisible()
  const title = await page.getByLabel('Title').inputValue()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export as PNG' }).click(),
  ])
  expect(download.suggestedFilename()).toBe(`${slug(title)}-calendar.png`)
  await download.saveAs(`test-results/export/${download.suggestedFilename()}`)
  const bytes = readFileSync((await download.path()) as string)
  expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47])
  expect(bytes.length).toBeGreaterThan(20 * 1024)
})

test('exports the Gantt as a vector PDF with Inter embedded', async ({ page }) => {
  await page.goto('./')
  const title = await page.getByLabel('Title').inputValue()
  await page.getByRole('tab', { name: 'Gantt' }).click()
  await expect(page.getByTestId('gantt-svg')).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export as PDF' }).click(),
  ])
  expect(download.suggestedFilename()).toBe(`${slug(title)}-gantt.pdf`)
  await download.saveAs(`test-results/export/${download.suggestedFilename()}`)
  const bytes = readFileSync((await download.path()) as string)
  const text = bytes.toString('latin1')
  expect(text.startsWith('%PDF')).toBe(true)
  expect(text).toMatch(/\/BaseFont\s*\/[A-Za-z+]*Inter/)
})

test('export buttons are disabled for an empty schedule', async ({ page }) => {
  await page.goto('./')
  const remove = page.getByRole('button', { name: /^Delete (phase|milestone) / })
  while ((await remove.count()) > 0) await remove.first().click()
  await expect(page.getByText('Add a phase to see the preview')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export as PNG' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Export as PDF' })).toBeDisabled()
})
