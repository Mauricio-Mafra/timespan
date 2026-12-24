import { fireEvent, render, screen, within } from '@testing-library/react'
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

test('the per-schedule Language select is gone; week start remains', () => {
  render(<App />)
  expect(screen.queryByRole('combobox', { name: 'Language' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Week starts on')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Week starts on'), { target: { value: '0' } })
  expect(active().weekStartsOn).toBe(0)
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
