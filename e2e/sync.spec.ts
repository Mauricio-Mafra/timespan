import { expect, test } from '@playwright/test'

test('edits sync across tabs, each tab keeps its own active schedule', async ({ context }) => {
  const a = await context.newPage()
  await a.goto('./')
  await a.getByLabel('Title', { exact: true }).fill('Shared plan')
  const b = await context.newPage()
  await b.goto('./')
  await expect(b.getByLabel('Title', { exact: true })).toHaveValue('Shared plan')

  // B creates and switches to a new schedule; A sees it in the list but stays on its own.
  await b.getByRole('button', { name: 'New schedule' }).click()
  await b.getByLabel('Title', { exact: true }).fill('Only in B')
  await expect(a.getByRole('button', { name: 'Switch to Only in B' })).toBeVisible()
  await expect(a.getByLabel('Title', { exact: true })).toHaveValue('Shared plan')

  // A edits its schedule; B's list picks up the new name while B stays on its schedule.
  await a.getByLabel('Title', { exact: true }).fill('Shared plan v2')
  await expect(b.getByRole('button', { name: 'Switch to Shared plan v2' })).toBeVisible()
  await expect(b.getByLabel('Title', { exact: true })).toHaveValue('Only in B')

  // No ping-pong: storage stays stable once both tabs settle.
  const read = () => a.evaluate(() => localStorage.getItem('timespan:v1'))
  await a.waitForTimeout(1500)
  const first = await read()
  await a.waitForTimeout(1500)
  expect(await read()).toBe(first)
})

test('a language change in one tab reaches the other', async ({ context }) => {
  const a = await context.newPage()
  await a.goto('./')
  const b = await context.newPage()
  await b.goto('./')
  await a.getByRole('button', { name: 'Español' }).click()
  await expect(b.getByRole('button', { name: 'Añadir fase' })).toBeVisible()
})
