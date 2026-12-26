import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import App from '../App'
import { appStore, freshData, selectActive } from '../store/store'

beforeEach(() => {
  appStore.setState(freshData())
  appStore.getState().setLocale('en')
})
afterEach(() => vi.restoreAllMocks())

const active = () => selectActive(appStore.getState())

test('lays out an editor section and a preview section', () => {
  render(<App />)
  expect(screen.getByRole('region', { name: 'Editor' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Preview' })).toBeInTheDocument()
})

test('changing the title input updates the store', () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Launch plan' } })
  expect(active().title).toBe('Launch plan')
})

test('clicking a flag switches the whole UI language', async () => {
  render(<App />)
  const group = screen.getByRole('group', { name: 'Language' })
  expect(within(group).getByRole('button', { name: 'English' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await userEvent.click(within(group).getByRole('button', { name: 'Español' }))
  expect(appStore.getState().locale).toBe('es')
  expect(screen.getByRole('button', { name: 'Añadir fase' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add phase' })).not.toBeInTheDocument()
  const es = screen.getByRole('group', { name: 'Idioma' })
  expect(within(es).getByRole('button', { name: 'Español' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(within(es).getByRole('button', { name: 'English' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  expect(within(es).getByRole('button', { name: 'Français' })).toHaveAttribute('lang', 'fr')
})

test('the per-schedule Language and Week start selects are gone', () => {
  render(<App />)
  expect(screen.queryByRole('combobox', { name: 'Language' })).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Week starts on')).not.toBeInTheDocument()
})

test('create adds a schedule and activates it', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'New schedule' }))
  expect(appStore.getState().order).toHaveLength(2)
  expect(appStore.getState().activeId).toBe(appStore.getState().order[1])
})

test('duplicate adds a copy', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Duplicate' }))
  expect(appStore.getState().order).toHaveLength(2)
})

test('switch activates another schedule', async () => {
  render(<App />)
  const first = appStore.getState().activeId
  await userEvent.click(screen.getByRole('button', { name: 'New schedule' }))
  await userEvent.click(screen.getAllByRole('button', { name: /^Switch to/ })[0] as HTMLElement)
  expect(appStore.getState().activeId).toBe(first)
})

test('delete asks for confirmation', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'New schedule' }))
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(confirm).toHaveBeenCalled()
  expect(appStore.getState().order).toHaveLength(2)
  confirm.mockReturnValue(true)
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(appStore.getState().order).toHaveLength(1)
})

test('syncs <html lang> to the active locale', async () => {
  render(<App />)
  expect(document.documentElement.lang).toBe('en')
  await userEvent.click(screen.getByRole('button', { name: 'Português (Brasil)' }))
  expect(document.documentElement.lang).toBe('pt-BR')
})

test('a cleared title is allowed and the list falls back to Untitled', () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: '' } })
  expect(active().title).toBe('')
  expect(screen.getByRole('button', { name: 'Switch to Untitled' })).toHaveTextContent('Untitled')
})

test('the schedules region is named by its heading', () => {
  render(<App />)
  const region = screen.getByRole('region', { name: 'Schedules' })
  expect(region).toHaveAttribute('aria-labelledby')
  expect(region).not.toHaveAttribute('aria-label')
})

describe('gantt settings', () => {
  test('the Gantt group has a Week labels select that updates the store', () => {
    render(<App />)
    const group = screen.getByRole('group', { name: 'Gantt' })
    const select = within(group).getByLabelText('Week labels') as HTMLSelectElement
    expect(select.value).toBe('month')
    fireEvent.change(select, { target: { value: 'project' } })
    expect(active().gantt.weekLabels).toBe('project')
  })
})

describe('calendar settings', () => {
  const cal = () => active().calendar

  test('has a Calendar group with the labelled selects', () => {
    render(<App />)
    const group = screen.getByRole('group', { name: 'Calendar' })
    for (const name of [
      'Day style',
      'Months per row',
      'Show from',
      'Show from, Year',
      'Show until',
      'Show until, Year',
    ]) {
      expect(within(group).getByLabelText(name)).toBeInstanceOf(HTMLSelectElement)
    }
  })

  test('day style and months per row update the store', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('Day style'), { target: { value: 'highlighter' } })
    expect(cal().dayStyle).toBe('highlighter')
    fireEvent.change(screen.getByLabelText('Months per row'), { target: { value: '3' } })
    expect(cal().monthsPerRow).toBe(3)
  })

  test('Show from: a month with no year uses the first year; Automatic clears it', () => {
    render(<App />)
    const year = screen.getByLabelText('Show from, Year')
    expect(year).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Show from'), { target: { value: '1' } })
    expect(cal().from).toBe('2026-01')
    expect(year).toBeEnabled()
    fireEvent.change(year, { target: { value: '2025' } })
    expect(cal().from).toBe('2025-01')
    fireEvent.change(screen.getByLabelText('Show from'), { target: { value: '' } })
    expect(cal().from).toBeNull()
    expect(year).toBeDisabled()
  })

  test('year window is first-5 to last+5', () => {
    render(<App />)
    const opts = [
      ...screen
        .getByLabelText('Show until, Year')
        .querySelectorAll<HTMLOptionElement>('option[value]:not([value=""])'),
    ].map((o) => Number(o.value))
    expect(opts[0]).toBe(2021)
    expect(opts[opts.length - 1]).toBe(2031)
  })

  test('a reversed range shows a note', () => {
    render(<App />)
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(document.querySelector('[aria-live="polite"] ')).not.toBeNull()
    act(() => appStore.getState().updateCalendar({ from: '2027-05', until: '2026-02' }))
    expect(screen.getByRole('note')).toHaveTextContent('both still only add months')
  })
})
