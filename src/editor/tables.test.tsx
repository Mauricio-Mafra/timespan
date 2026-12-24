import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach } from 'vitest'
import App from '../App'
import { PALETTE } from '../model/palette'
import { appStore, freshData, selectActive } from '../store/store'

beforeEach(() => {
  appStore.setState(freshData())
  appStore.getState().updateSettings({ locale: 'en' })
})

const active = () => selectActive(appStore.getState())
const rowOf = (name: string) => {
  const row = screen.getByDisplayValue(name).closest('li')
  if (!row) throw new Error(`no row for ${name}`)
  return row
}

function addNamedPhase(name: string, start: string, end: string) {
  const id = appStore.getState().addPhase()
  appStore.getState().updatePhase(id, { name, start, end })
  return id
}

test('Add phase adds a row with default dates', async () => {
  render(<App />)
  const before = active().phases.length
  await userEvent.click(screen.getByRole('button', { name: 'Add phase' }))
  const phases = active().phases
  expect(phases).toHaveLength(before + 1)
  const added = phases[phases.length - 1]
  expect(added?.start).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(added?.end).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(screen.getByDisplayValue(added?.name ?? '')).toBeInTheDocument()
})

test('end before start shows a localized alert and marks the input invalid', () => {
  const id = addNamedPhase('Alpha', '2026-09-10', '2026-09-20')
  render(<App />)
  const end = within(rowOf('Alpha')).getByLabelText('End of Alpha')
  fireEvent.change(end, { target: { value: '2026-09-01' } })
  expect(active().phases.find((p) => p.id === id)?.end).toBe('2026-09-01')
  const alert = within(rowOf('Alpha')).getByRole('alert')
  expect(alert).toHaveTextContent('The end date is before the start date')
  const endAfter = within(rowOf('Alpha')).getByLabelText('End of Alpha')
  expect(endAfter).toHaveAttribute('aria-invalid', 'true')
  expect(endAfter).toHaveAttribute('aria-describedby', alert.id)
})

test('an empty date is stored as an empty string and flagged', () => {
  addNamedPhase('Beta', '2026-09-10', '2026-09-20')
  render(<App />)
  fireEvent.change(within(rowOf('Beta')).getByLabelText('Start of Beta'), { target: { value: '' } })
  expect(active().phases.find((p) => p.name === 'Beta')?.start).toBe('')
  expect(within(rowOf('Beta')).getByRole('alert')).toHaveTextContent('Date is missing or invalid')
})

test('expanding a phase and adding a task shows a task row', async () => {
  const id = addNamedPhase('Gamma', '2026-09-10', '2026-09-20')
  render(<App />)
  expect(screen.queryByRole('button', { name: 'Add task' })).not.toBeInTheDocument()
  await userEvent.click(
    within(rowOf('Gamma')).getByRole('button', { name: 'Expand tasks of Gamma' }),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Add task' }))
  const tasks = active().phases.find((p) => p.id === id)?.tasks ?? []
  expect(tasks).toHaveLength(1)
  expect(screen.getByDisplayValue(tasks[0]?.name ?? '')).toBeInTheDocument()
})

test('move up and down reorder phases', async () => {
  addNamedPhase('First', '2026-10-01', '2026-10-05')
  addNamedPhase('Second', '2026-10-06', '2026-10-10')
  render(<App />)
  const names = () => active().phases.map((p) => p.name)
  await userEvent.click(screen.getByRole('button', { name: 'Move Second up' }))
  expect(names().slice(-2)).toEqual(['Second', 'First'])
  await userEvent.click(screen.getByRole('button', { name: 'Move Second down' }))
  expect(names().slice(-2)).toEqual(['First', 'Second'])
})

test('a task outside its phase shows a warning, not an alert', async () => {
  const id = addNamedPhase('Delta', '2026-09-10', '2026-09-20')
  const taskId = appStore.getState().addTask(id)
  appStore
    .getState()
    .updateTask(id, taskId, { name: 'Late task', start: '2026-09-18', end: '2026-09-30' })
  render(<App />)
  await userEvent.click(
    within(rowOf('Delta')).getByRole('button', { name: 'Expand tasks of Delta' }),
  )
  const row = rowOf('Late task')
  expect(within(row).queryByRole('alert')).not.toBeInTheDocument()
  expect(within(row).getByRole('status')).toHaveTextContent(
    "This task falls outside its phase's dates",
  )
})

test('color is chosen from palette swatches or a custom color input', async () => {
  const id = addNamedPhase('Epsilon', '2026-09-10', '2026-09-20')
  render(<App />)
  const row = rowOf('Epsilon')
  const target = PALETTE[3] as string
  await userEvent.click(within(row).getByRole('button', { name: `Color ${target} for Epsilon` }))
  expect(active().phases.find((p) => p.id === id)?.color).toBe(target)
  fireEvent.change(within(row).getByLabelText('Custom color for Epsilon'), {
    target: { value: '#123456' },
  })
  expect(active().phases.find((p) => p.id === id)?.color).toBe('#123456')
})

test('milestones can be added, edited and deleted', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Add milestone' }))
  const ms = active().milestones[active().milestones.length - 1]
  expect(ms).toBeDefined()
  fireEvent.change(screen.getByLabelText(`Date of ${ms?.name}`), { target: { value: '' } })
  expect(
    screen.getAllByRole('alert').some((a) => a.textContent === 'Date is missing or invalid'),
  ).toBe(true)
  await userEvent.click(screen.getByRole('button', { name: `Delete milestone ${ms?.name}` }))
  expect(active().milestones.find((m) => m.id === ms?.id)).toBeUndefined()
})

test('deleting a phase removes it without confirmation', async () => {
  const id = addNamedPhase('Zeta', '2026-09-10', '2026-09-20')
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Delete phase Zeta' }))
  expect(active().phases.find((p) => p.id === id)).toBeUndefined()
})

test('table labels follow the schedule locale', () => {
  appStore.getState().updateSettings({ locale: 'pt-BR' })
  render(<App />)
  expect(screen.getByRole('button', { name: 'Adicionar fase' })).toBeInTheDocument()
})
