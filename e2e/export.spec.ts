import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'

const TITLE = 'Sample project'
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47]

async function exportAs(page: Page, ext: 'PNG' | 'PDF', expectedName: string): Promise<Buffer> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: `Export as ${ext}` }).click(),
  ])
  expect(download.suggestedFilename()).toBe(expectedName)
  await download.saveAs(`test-results/export/${expectedName}`)
  return readFileSync((await download.path()) as string)
}

test('exports PNG and PDF of both views', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(TITLE)
  await expect(page.getByTestId('calendar-svg')).toBeVisible()

  const calPng = await exportAs(page, 'PNG', 'sample-project-calendar.png')
  expect([...calPng.subarray(0, 4)]).toEqual(PNG_MAGIC)
  expect(calPng.length).toBeGreaterThan(20 * 1024)

  const calPdf = await exportAs(page, 'PDF', 'sample-project-calendar.pdf')
  expect(calPdf.toString('latin1').startsWith('%PDF')).toBe(true)

  await page.getByRole('tab', { name: 'Gantt' }).click()
  await expect(page.getByTestId('gantt-svg')).toBeVisible()

  const ganttPng = await exportAs(page, 'PNG', 'sample-project-gantt.png')
  expect([...ganttPng.subarray(0, 4)]).toEqual(PNG_MAGIC)

  const ganttPdf = (await exportAs(page, 'PDF', 'sample-project-gantt.pdf')).toString('latin1')
  expect(ganttPdf.startsWith('%PDF')).toBe(true)
  expect(ganttPdf).toMatch(/\/BaseFont\s*\/[A-Za-z+]*Inter/)
})

test('export buttons are disabled for an empty schedule', async ({ page }) => {
  await page.goto('./')
  const remove = page.getByRole('button', { name: /^Delete (phase|milestone) / })
  for (let i = 0; (await remove.count()) > 0; i++) {
    expect(i, 'too many items to delete').toBeLessThan(50)
    await remove.first().click()
  }
  await expect(page.getByText('Add a phase to see the preview')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export as PNG' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Export as PDF' })).toBeDisabled()
})
