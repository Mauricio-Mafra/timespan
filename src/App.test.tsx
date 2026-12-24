import { render, screen } from '@testing-library/react'
import App from './App'

test('renders the logo mark and the Timespan wordmark', () => {
  const { container } = render(<App />)
  const heading = screen.getByRole('heading', { name: 'Timespan' })
  expect(heading).toHaveClass('wordmark')
  const mark = container.querySelector('.app-header svg')
  expect(mark).toHaveAttribute('aria-hidden', 'true')
})
