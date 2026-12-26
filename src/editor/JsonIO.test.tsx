import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, vi } from 'vitest'
import { appStore, freshData, selectActive } from '../store/store'
import JsonIO from './JsonIO'

beforeEach(() => {
  appStore.setState(freshData())
  appStore.getState().setLocale('en')
})

const count = () => appStore.getState().order.length

function pick(text: string) {
  const input = screen.getByLabelText('Open JSON') as HTMLInputElement
  const file = new File([text], 'in.json', { type: 'application/json' })
  return userEvent.upload(input, file)
}

test('opening a valid file adds a schedule and makes it active', async () => {
  const src = selectActive(appStore.getState())
  const json = JSON.stringify({ ...src, title: 'Imported plan' })
  render(<JsonIO />)
  const before = count()
  await pick(json)
  await waitFor(() => expect(count()).toBe(before + 1))
  const a = selectActive(appStore.getState())
  expect(a.title).toBe('Imported plan')
  expect(a.phases).toEqual(src.phases)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('invalid JSON shows an alert and leaves the store unchanged', async () => {
  render(<JsonIO />)
  const before = count()
  await pick('{')
  expect(await screen.findByRole('alert')).toHaveTextContent("isn't valid JSON")
  expect(count()).toBe(before)
})

test('a non-schedule file shows the not-a-schedule alert', async () => {
  render(<JsonIO />)
  await pick('{"hello":1}')
  expect(await screen.findByRole('alert')).toHaveTextContent("isn't a timespan schedule")
})

test('an unsupported version shows the version alert, cleared by a later success', async () => {
  render(<JsonIO />)
  const before = count()
  await pick('{"version":99}')
  expect(await screen.findByRole('alert')).toHaveTextContent('newer version')
  expect(count()).toBe(before)
  await pick(JSON.stringify(selectActive(appStore.getState())))
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
})

test('the download button is labelled', () => {
  render(<JsonIO />)
  expect(screen.getByRole('button', { name: 'Download JSON' })).toBeInTheDocument()
})

test('a file whose text() rejects shows the invalid-json alert', async () => {
  render(<JsonIO />)
  const before = count()
  const file = new File(['{}'], 'in.json', { type: 'application/json' })
  Object.defineProperty(file, 'text', { value: () => Promise.reject(new Error('read failed')) })
  await userEvent.upload(screen.getByLabelText('Open JSON'), file)
  expect(await screen.findByRole('alert')).toHaveTextContent("isn't valid JSON")
  expect(count()).toBe(before)
})

test('a file over 5 MB is rejected without being read', async () => {
  render(<JsonIO />)
  const before = count()
  const file = new File(['{}'], 'big.json', { type: 'application/json' })
  const text = vi.fn(() => Promise.resolve('{}'))
  Object.defineProperty(file, 'size', { value: 5 * 1024 * 1024 + 1 })
  Object.defineProperty(file, 'text', { value: text })
  await userEvent.upload(screen.getByLabelText('Open JSON'), file)
  expect(await screen.findByRole('alert')).toHaveTextContent('too large')
  expect(text).not.toHaveBeenCalled()
  expect(count()).toBe(before)
})

test('a legacy file carrying a locale still opens, and the locale is ignored', async () => {
  const src = selectActive(appStore.getState())
  render(<JsonIO />)
  const before = count()
  await pick(JSON.stringify({ ...src, locale: 'fr', title: 'Old file' }))
  await waitFor(() => expect(count()).toBe(before + 1))
  expect(selectActive(appStore.getState()).title).toBe('Old file')
  expect('locale' in selectActive(appStore.getState())).toBe(false)
  expect(appStore.getState().locale).toBe('en')
})

test('a file without calendar opens with the default calendar', async () => {
  const { calendar: _c, ...rest } = selectActive(appStore.getState())
  render(<JsonIO />)
  const before = count()
  await pick(JSON.stringify({ ...rest, title: 'Old calendar-less file' }))
  await waitFor(() => expect(count()).toBe(before + 1))
  expect(selectActive(appStore.getState()).calendar).toEqual({
    dayStyle: 'squares',
    monthsPerRow: 4,
    from: null,
    until: null,
  })
})
