import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import App from '../App'
import { appStore, freshData, selectActive } from '../store/store'

beforeEach(() => {
  appStore.setState(freshData())
  appStore.getState().updateSettings({ locale: 'en' })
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

test('switching language to French relabels the UI', async () => {
  render(<App />)
  await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
  expect(active().locale).toBe('fr')
  expect(screen.getByLabelText('Titre')).toBeInTheDocument()
  expect(screen.queryByLabelText('Title')).not.toBeInTheDocument()
})

test('language and week start options are localized/native', () => {
  render(<App />)
  const lang = screen.getByLabelText('Language')
  expect(within(lang).getByRole('option', { name: 'Português (Brasil)' })).toBeInTheDocument()
  expect(within(lang).getByRole('option', { name: 'Español' })).toBeInTheDocument()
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
  await userEvent.selectOptions(screen.getByLabelText('Language'), 'pt-BR')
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
