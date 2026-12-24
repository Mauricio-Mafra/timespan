import { mkdirSync } from 'node:fs'
import { type Page, test } from '@playwright/test'
import { sampleSchedule, stressSchedules } from '../../src/model/samples'
import type { Locale, Schedule } from '../../src/model/types'

const OUT = 'test-results/visual'
const LOCALES = ['pt-BR', 'en', 'es', 'fr'] as const

// Schedules and the app language are seeded through localStorage.
async function seed(page: Page, schedule: Schedule, locale: Locale = 'en') {
  const data = {
    version: 1,
    schedules: { [schedule.id]: schedule },
    order: [schedule.id],
    activeId: schedule.id,
    locale,
  }
  await page.addInitScript(
    (json) => localStorage.setItem('timespan:v1', json),
    JSON.stringify(data),
  )
}

type View = 'calendar' | 'gantt'

async function shoot(page: Page, view: View, name: string) {
  mkdirSync(OUT, { recursive: true })
  await page.goto('./')
  if (view === 'gantt') await page.getByRole('tab', { name: /gantt/i }).click()
  await page.getByTestId(`${view}-svg`).screenshot({ path: `${OUT}/${view}-${name}.png` })
}

for (const view of ['calendar', 'gantt'] as const) {
  for (const locale of LOCALES) {
    test(`${view} sample ${locale}`, async ({ page }) => {
      await seed(page, sampleSchedule(locale), locale)
      await shoot(page, view, `sample-${locale}`)
    })
  }

  for (const [key, schedule] of Object.entries(stressSchedules)) {
    if (key === 'empty') {
      test(`${view} empty placeholder`, async ({ page }) => {
        await seed(page, schedule)
        mkdirSync(OUT, { recursive: true })
        await page.goto('./')
        if (view === 'gantt') await page.getByRole('tab', { name: /gantt/i }).click()
        await page.locator('.preview-empty').screenshot({ path: `${OUT}/empty-${view}.png` })
      })
      continue
    }
    test(`${view} stress ${key}`, async ({ page }) => {
      await seed(page, schedule)
      await shoot(page, view, `stress-${key}`)
    })
  }
}
