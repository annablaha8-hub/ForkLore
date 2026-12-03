import { AuthContext } from '../../auth/context'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SignUp from './SignUp'

const setUser = vi.fn()

// Renders the signup page with a stand-in login route to check navigation
function renderSignUp() {
  render(
    <AuthContext.Provider value={{ user: null, setUser }}>
      <MemoryRouter initialEntries={['/signup']}>
        <Routes>
          <Route path="/signup" element={<SignUp />} />
          <Route path="/login" element={<h1>Login page</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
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
        setUser.mockClear()
    })

    it('requires every field', () => {
        renderSignUp()

        expect(screen.getByLabelText(/username/i)).toBeRequired()
        expect(screen.getByLabelText(/email/i)).toBeRequired()
        expect(screen.getByLabelText(/^password/i)).toBeRequired()
        expect(screen.getByLabelText(/confirm password/i)).toBeRequired()
    })

    it('opens account creation help and preserves entered details when dismissed', async () => {
        renderSignUp()

        fireEvent.change(screen.getByLabelText(/username/i), { target: { value: 'alice' } })
        fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'alice@example.com' } })
        fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'secret123' } })
        fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'secret123' } })
        fireEvent.click(screen.getByRole('button', { name: 'Help' }))

        expect(await screen.findByRole('dialog', { name: 'Create account help' }))
            .toHaveTextContent(/create a ForkLore account/i)
        fireEvent.click(screen.getByRole('button', { name: 'Close help' }))

        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
        expect(screen.getByLabelText(/username/i)).toHaveValue('alice')
        expect(screen.getByLabelText(/email/i)).toHaveValue('alice@example.com')
        expect(screen.getByLabelText(/^password/i)).toHaveValue('secret123')
        expect(screen.getByLabelText(/confirm password/i)).toHaveValue('secret123')
    })

    it('creates the user and navigates to login', async () => {
        const created = { id: 1, username: 'alice', email: 'alice@example.com' }
        const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => created })
        vi.stubGlobal('fetch', fetchMock)
        renderSignUp()

        submitForm({ username: 'alice', email: 'alice@example.com', password: 'secret123', confirm: 'secret123' })

        expect(await screen.findByRole('heading', { name: /login page/i })).toBeInTheDocument()
        expect(setUser).not.toHaveBeenCalled()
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
    expect(setUser).not.toHaveBeenCalled()
    })
})
