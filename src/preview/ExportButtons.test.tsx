import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { vi } from 'vitest'
import ExportButtons from './ExportButtons'

const exp = vi.hoisted(() => ({
  svgToPng: vi.fn(),
  svgToPdf: vi.fn(),
  downloadBlob: vi.fn(),
  exportFilename: vi.fn((t: string, v: string, e: string) => `${t}-${v}.${e}`),
}))
vi.mock('../export/export', () => exp)

function setup(disabled = false) {
  const ref = createRef<SVGSVGElement>()
  ;(ref as { current: SVGSVGElement | null }).current = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'svg',
  )
  const props = { svgRef: ref, locale: 'en', disabled } as const
  const ui = (view: 'calendar' | 'gantt', title: string) => (
    <ExportButtons {...props} view={view} title={title} />
  )
  const r = render(ui('calendar', 'T'))
  return (view: 'calendar' | 'gantt', title: string) => r.rerender(ui(view, title))
}

beforeEach(() => vi.clearAllMocks())

test('disables both buttons while an export runs, then downloads', async () => {
  let resolve: (b: Blob) => void = () => undefined
  exp.svgToPng.mockReturnValue(new Promise<Blob>((r) => (resolve = r)))
  setup()
  await userEvent.click(screen.getByRole('button', { name: 'Export as PNG' }))
  expect(screen.getByRole('button', { name: 'Export as PNG' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Export as PDF' })).toBeDisabled()
  resolve(new Blob(['x']))
  await waitFor(() => expect(exp.downloadBlob).toHaveBeenCalled())
  await waitFor(() => expect(screen.getByRole('button', { name: 'Export as PNG' })).toBeEnabled())
})

test('shows an alert on failure and clears it on the next attempt', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  exp.svgToPng.mockRejectedValueOnce(new Error('boom'))
  setup()
  await userEvent.click(screen.getByRole('button', { name: 'Export as PNG' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Export failed. Try again.')
  exp.svgToPng.mockResolvedValueOnce(new Blob(['x']))
  await userEvent.click(screen.getByRole('button', { name: 'Export as PNG' }))
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
})

test('uses the view and title from click time even if they change mid-export', async () => {
  let resolve: (b: Blob) => void = () => undefined
  exp.svgToPng.mockReturnValue(new Promise<Blob>((r) => (resolve = r)))
  const rerender = setup()
  await userEvent.click(screen.getByRole('button', { name: 'Export as PNG' }))
  rerender('gantt', 'Other')
  resolve(new Blob(['x']))
  await waitFor(() => expect(exp.downloadBlob).toHaveBeenCalled())
  expect(exp.downloadBlob.mock.calls[0]?.[1]).toBe('T-calendar.png')
})

test('is disabled when told so', () => {
  setup(true)
  expect(screen.getByRole('button', { name: 'Export as PDF' })).toBeDisabled()
})
