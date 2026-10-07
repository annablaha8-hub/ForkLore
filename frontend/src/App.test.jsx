import { fireEvent, render, screen } from '@testing-library/react'
import App from './App'
import { test, expect } from 'vitest'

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