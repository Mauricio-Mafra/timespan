import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach } from 'vitest'
import { appStore, freshData, selectActive } from '../store/store'
import PreviewPane from './PreviewPane'

beforeEach(() => {
  appStore.setState(freshData())
  appStore.getState().setLocale('en')
})

function clearAll() {
  const s = selectActive(appStore.getState())
  for (const p of s.phases) appStore.getState().removePhase(p.id)
  for (const m of s.milestones) appStore.getState().removeMilestone(m.id)
}

test('shows the calendar by default and the toggle switches views', async () => {
  render(<PreviewPane />)
  expect(screen.getByTestId('calendar-svg')).toBeInTheDocument()
  expect(screen.queryByTestId('gantt-svg')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Gantt' }))
  expect(screen.getByTestId('gantt-svg')).toBeInTheDocument()
  expect(screen.queryByTestId('calendar-svg')).not.toBeInTheDocument()
  expect(screen.getByRole('tab', { name: 'Gantt' })).toHaveAttribute('aria-selected', 'true')
})

test('arrow keys move between tabs', async () => {
  render(<PreviewPane />)
  screen.getByRole('tab', { name: 'Calendar' }).focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(screen.getByRole('tab', { name: 'Gantt' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('tab', { name: 'Gantt' })).toHaveFocus()
  await userEvent.keyboard('{ArrowLeft}')
  expect(screen.getByRole('tab', { name: 'Calendar' })).toHaveAttribute('aria-selected', 'true')
})

test('the tabpanel is labelled by the active tab', () => {
  render(<PreviewPane />)
  expect(screen.getByRole('tabpanel', { name: 'Calendar' })).toBeInTheDocument()
})

test('an empty schedule shows the empty message and no svg', () => {
  clearAll()
  render(<PreviewPane />)
  expect(screen.getByText('Add a phase to see the preview')).toBeInTheDocument()
  expect(screen.queryByTestId('calendar-svg')).not.toBeInTheDocument()
})

test('a phase with end before start does not throw and is left out', () => {
  clearAll()
  const id = appStore.getState().addPhase()
  appStore.getState().updatePhase(id, { name: 'Bad', start: '2026-09-20', end: '2026-09-10' })
  render(<PreviewPane />)
  expect(screen.getByText('Add a phase to see the preview')).toBeInTheDocument()
})

test('a schedule spanning more than 10 years shows tooLong and disables export', () => {
  clearAll()
  const id = appStore.getState().addPhase()
  appStore.getState().updatePhase(id, { name: 'Long', start: '2026-01-01', end: '2040-01-01' })
  render(<PreviewPane />)
  expect(screen.getByText(/spans more than 10 years/)).toBeInTheDocument()
  expect(screen.queryByTestId('calendar-svg')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /png/i })).toBeDisabled()
})

test('views render month names in the app language and follow changes', () => {
  render(<PreviewPane />)
  const svg = () => screen.getByTestId('calendar-svg')
  expect(svg()).toHaveTextContent('September 2026')
  act(() => appStore.getState().setLocale('es'))
  expect(svg()).toHaveTextContent('Septiembre 2026')
  act(() => appStore.getState().setLocale('fr'))
  expect(svg()).toHaveTextContent('Septembre 2026')
})

test('a range on a schedule with no dates shows an empty calendar, but not a Gantt', async () => {
  clearAll()
  act(() => appStore.getState().updateCalendar({ from: '2027-01', until: '2027-06' }))
  render(<PreviewPane />)
  expect(document.querySelectorAll('[data-month-header]')).toHaveLength(6)
  expect(screen.getByRole('button', { name: /png/i })).toBeEnabled()
  await userEvent.click(screen.getByRole('tab', { name: 'Gantt' }))
  expect(screen.queryByTestId('gantt-svg')).not.toBeInTheDocument()
  expect(screen.getByText('Add a phase to see the preview')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /png/i })).toBeDisabled()
})
