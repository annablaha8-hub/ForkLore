import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { AuthProvider } from '../../auth/AuthContext'
import Login from './Login'

/**
 * Tests for the Login component, ensuring that the login form renders correctly
 * and the password visibility toggle functions as expected.
 */

describe('Login', () => {
  const renderLogin = () => render(
    <AuthProvider>
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    </AuthProvider>,
  )

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // Test for rendering the login form correctly with all required fields and the submit button
  it('renders the login heading and form fields', () => {
    renderLogin()

    expect(
      screen.getByRole('heading', { name: /^log in$/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/username/i)).toBeRequired()
    expect(screen.getByLabelText(/^password/i)).toBeRequired()
    expect(screen.getByLabelText(/^password/i)).toHaveAttribute(
      'type',
      'password',
    )
    expect(
      screen.getByRole('button', { name: /^log in$/i }),
    ).toHaveAttribute('type', 'submit')
  })

  // Test for toggling the password visibility without clearing the entered password
  it('toggles password visibility without clearing the password', () => {
    renderLogin()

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

  it('opens page help and returns to the form without losing entered credentials', async () => {
    renderLogin()

    fireEvent.change(screen.getByLabelText(/username/i), { target: { value: 'alice' } })
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'secret123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Help' }))

    expect(await screen.findByRole('dialog', { name: 'Log in help' }))
      .toHaveTextContent(/enter your username and password/i)
    fireEvent.click(screen.getByRole('button', { name: 'Close help' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByLabelText(/username/i)).toHaveValue('alice')
    expect(screen.getByLabelText(/^password/i)).toHaveValue('secret123')
  })

  it('submits credentials and displays the logged-in user', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 7, username: 'alice' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    renderLogin()
    fireEvent.change(screen.getByLabelText(/username/i), {
      target: { value: 'alice' },
    })
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'secret123' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice', password: 'secret123' }),
    })
  })

  it('displays an error when the credentials are rejected', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401 }),
    )

    renderLogin()
    fireEvent.change(screen.getByLabelText(/username/i), {
      target: { value: 'alice' },
    })
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'incorrect' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid username or password.',
    )
  })
})