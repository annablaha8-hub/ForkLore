import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import Settings from './Settings'

// Renders the settings route for a logged-in user, with a home route for redirect assertions.
function renderSettings(user, setUser = vi.fn()) {
  render(
    <AuthContext.Provider value={{ user, setUser }}>
      <MemoryRouter initialEntries={['/settings']}>
        <Routes>
          <Route path="/settings" element={<Settings />} />
          <Route path="/" element={<p>home page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  return { setUser }
}

describe('Settings', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the settings sections and profile menu for a logged-in user', () => {
    renderSettings({ id: 7, username: 'alice' })

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Account' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /open account menu/i })).toBeInTheDocument()
    expect(screen.getByText(/current username: alice/i)).toBeInTheDocument()
    const accountContent = screen.getByRole('heading', { name: 'Account' }).parentElement
    const accountText = accountContent.textContent
    expect(accountText.indexOf('Current Username: alice'))
      .toBeLessThan(accountText.indexOf('Change Username:'))
    expect(accountText.indexOf('Change Username:'))
      .toBeLessThan(accountText.indexOf('Change Password:'))
    expect(screen.getByRole('heading', { name: 'Change Username:' }))
      .toHaveClass('MuiTypography-subtitle1')
    expect(screen.getByRole('heading', { name: 'Change Password:' }))
      .toHaveClass('MuiTypography-subtitle1')
    expect(screen.getByRole('button', { name: /^change username$/i }))
      .toHaveClass('settings-action-button')
    expect(screen.getByRole('button', { name: /^change password$/i })).toBeInTheDocument()
    expect(screen.queryByLabelText(/^new username/i)).not.toBeInTheDocument()
  })

  it('redirects a logged-out visitor to the home page', () => {
    renderSettings(null)

    expect(screen.getByText('home page')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument()
  })

  it('updates the username and confirms the change', async () => {
    const updated = { id: 7, username: 'alicia', email: 'a@x.com' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updated })
    vi.stubGlobal('fetch', fetchMock)
    const { setUser } = renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))
    fireEvent.change(screen.getByLabelText(/^new username/i), { target: { value: 'alicia' } })
    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))

    expect(await screen.findByRole('status')).toHaveTextContent(/username has been updated/i)
    await waitFor(() => expect(setUser).toHaveBeenCalledWith(updated))
    expect(screen.queryByLabelText(/^new username/i)).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/username', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alicia' }),
    })
  })

  it('does not send an unchanged username', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))
    fireEvent.change(screen.getByLabelText(/^new username/i), { target: { value: 'alice' } })
    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/must be different/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the server error when the username is taken', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 409 }))
    const { setUser } = renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))
    fireEvent.change(screen.getByLabelText(/^new username/i), { target: { value: 'bob' } })
    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/already taken/i)
    expect(setUser).not.toHaveBeenCalled()
  })

  it('opens the password change dialog from Settings', () => {
    renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByRole('button', { name: /^change password$/i }))

    expect(screen.getByLabelText(/current password/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^new password/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/confirm new password/i)).toBeInTheDocument()
  })
})
