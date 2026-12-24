import { mkdirSync } from 'node:fs'
import { type Page, test } from '@playwright/test'
import { sampleSchedule, stressSchedules } from '../../src/model/samples'
import type { Schedule } from '../../src/model/types'

const OUT = 'test-results/visual'
const LOCALES = ['pt-BR', 'en', 'es', 'fr'] as const

// Before Feature 8 (JSON import) exists, schedules are seeded through localStorage.
async function seed(page: Page, schedule: Schedule) {
  const data = {
    version: 1,
    schedules: { [schedule.id]: schedule },
    order: [schedule.id],
    activeId: schedule.id,
  }
  await page.addInitScript(
    (json) => localStorage.setItem('timespan:v1', json),
    JSON.stringify(data),
  )
}

async function shoot(page: Page, name: string) {
  mkdirSync(OUT, { recursive: true })
  await page.goto('./')
  await page.getByTestId('calendar-svg').screenshot({ path: `${OUT}/${name}.png` })
}

for (const locale of LOCALES) {
  test(`calendar sample ${locale}`, async ({ page }) => {
    await seed(page, sampleSchedule(locale))
    await shoot(page, `calendar-sample-${locale}`)
  })
}

for (const [key, schedule] of Object.entries(stressSchedules)) {
  if (key === 'empty') continue // empty shows the placeholder, no calendar SVG
  test(`calendar stress ${key}`, async ({ page }) => {
    await seed(page, schedule)
    await shoot(page, `calendar-stress-${key}`)
  })
}
