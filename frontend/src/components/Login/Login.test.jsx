import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Login from './Login'

/**
 * Tests for the Login component, ensuring that the login form renders correctly
 * and the password visibility toggle functions as expected.
 */

describe('Login', () => {

  // Test for rendering the login form correctly with all required fields and the submit button
  it('renders the login heading and form fields', () => {
    render(<Login />)

    expect(
      screen.getByRole('heading', { name: /^login$/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/username/i)).toBeRequired()
    expect(screen.getByLabelText(/^password/i)).toBeRequired()
    expect(screen.getByLabelText(/^password/i)).toHaveAttribute(
      'type',
      'password',
    )
    expect(
      screen.getByRole('button', { name: /^login$/i }),
    ).toHaveAttribute('type', 'submit')
  })

  // Test for toggling the password visibility without clearing the entered password
  it('toggles password visibility without clearing the password', () => {
    render(<Login />)

    const passwordInput = screen.getByLabelText(/^password/i)
    const visibilityToggle = screen.getByRole('button', {
      name: /toggle password visibility/i,
    })

    fireEvent.change(passwordInput, { target: { value: 'secret123' } })
    expect(passwordInput).toHaveAttribute('type', 'password')

    fireEvent.click(visibilityToggle)
    expect(passwordInput).toHaveAttribute('type', 'text')
    expect(passwordInput).toHaveValue('secret123')

    fireEvent.click(visibilityToggle)
    expect(passwordInput).toHaveAttribute('type', 'password')
    expect(passwordInput).toHaveValue('secret123')
  })
})