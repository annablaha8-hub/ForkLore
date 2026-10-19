import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SignUp from './SignUp'

// Renders the signup page with a stand-in login route to check navigation
function renderSignUp() {
  render(
    <MemoryRouter initialEntries={['/signup']}>
      <Routes>
        <Route path="/signup" element={<SignUp />} />
        <Route path="/login" element={<h1>Login page</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

// Fills in the form and submits it
function submitForm({ username, email, password, confirm }) {
  fireEvent.change(screen.getByLabelText(/username/i), { target: { value: username } })
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: password } })
  fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: confirm } })
  fireEvent.click(screen.getByRole('button', { name: /^create account$/i }))
}

// Tests for the signup page
describe('SignUp', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('requires every field', () => {
    renderSignUp()

    expect(screen.getByLabelText(/username/i)).toBeRequired()
    expect(screen.getByLabelText(/email/i)).toBeRequired()
    expect(screen.getByLabelText(/^password/i)).toBeRequired()
    expect(screen.getByLabelText(/confirm password/i)).toBeRequired()
  })

  it('creates the user and goes to the login page', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 1, username: 'alice', email: 'alice@example.com' }),
    })
    vi.stubGlobal('fetch', fetchMock)
    renderSignUp()

    submitForm({ username: 'alice', email: 'alice@example.com', password: 'secret123', confirm: 'secret123' })

    expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice', email: 'alice@example.com', password: 'secret123' }),
    })
  })

  it('does not send anything when the passwords do not match', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderSignUp()

    submitForm({ username: 'alice', email: 'alice@example.com', password: 'secret123', confirm: 'other' })

    expect(screen.getByRole('alert')).toHaveTextContent(/do not match/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows an error when the username or email is taken', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 409 }))
    renderSignUp()

    submitForm({ username: 'alice', email: 'alice@example.com', password: 'secret123', confirm: 'secret123' })

    expect(await screen.findByRole('alert')).toHaveTextContent(/already taken/i)
  })
})
