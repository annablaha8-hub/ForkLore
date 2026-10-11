import { fireEvent, render, screen } from '@testing-library/react'
import App from './App'
import { afterEach, test, expect, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
})

// Tests for the main App component, currently checking home renders 
test('renders the app', () => {
  render(<App />)

  expect(screen.getByText(/home/i)).toBeInTheDocument()
})

// Test for navigating to the login page from the account menu
test('navigates to the login page from the account menu', () => {
  render(<App />)

  fireEvent.click(screen.getByRole('button', { name: /open account menu/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /log in/i }))

  expect(screen.getByRole('heading', { name: /login/i })).toBeInTheDocument()
})

// Test for the full login flow, ensuring the user is welcomed on the home page after successful login.
test('returns to the home page and welcomes the user after login', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 7, username: 'alice' }),
    }),
  )
  render(<App />)

  fireEvent.click(screen.getByRole('button', { name: /open account menu/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /log in/i }))
  fireEvent.change(screen.getByLabelText(/username/i), {
    target: { value: 'alice' },
  })
  fireEvent.change(screen.getByLabelText(/^password/i), {
    target: { value: 'secret123' },
  })
  fireEvent.click(screen.getByRole('button', { name: /^login$/i }))

  expect(await screen.findByText('Welcome alice')).toBeInTheDocument()
})