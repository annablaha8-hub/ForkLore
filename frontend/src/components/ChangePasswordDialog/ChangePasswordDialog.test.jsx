import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import ChangePasswordDialog from './ChangePasswordDialog'

// Renders the dialog for a logged-in user, with a spy for the close callback
function renderDialog() {
  const onClose = vi.fn()
  render(
    <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser: vi.fn() }}>
      <ChangePasswordDialog open onClose={onClose} />
    </AuthContext.Provider>,
  )
  return { onClose }
}

// Fills in the three password fields and submits the form
function submitPasswords(current, next, confirm) {
  fireEvent.change(screen.getByLabelText(/current password/i), { target: { value: current } })
  fireEvent.change(screen.getByLabelText(/^new password/i), { target: { value: next } })
  fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: confirm } })
  fireEvent.click(screen.getByRole('button', { name: /^change password$/i }))
}

// Tests for the change password dialog
describe('ChangePasswordDialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('requires all three password fields', () => {
    renderDialog()

    expect(screen.getByLabelText(/current password/i)).toBeRequired()
    expect(screen.getByLabelText(/^new password/i)).toBeRequired()
    expect(screen.getByLabelText(/confirm new password/i)).toBeRequired()
  })

  it('sends the change and confirms it', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 })
    vi.stubGlobal('fetch', fetchMock)
    renderDialog()

    submitPasswords('old-pw', 'new-pw', 'new-pw')

    expect(await screen.findByRole('status')).toHaveTextContent(/password has been changed/i)
    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'old-pw', newPassword: 'new-pw' }),
    })
  })

  it('does not send anything when the new passwords do not match', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderDialog()

    submitPasswords('old-pw', 'new-pw', 'different')

    expect(screen.getByRole('alert')).toHaveTextContent(/do not match/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not send anything when the new password equals the current one', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderDialog()

    submitPasswords('same-pw', 'same-pw', 'same-pw')

    expect(screen.getByRole('alert')).toHaveTextContent(/must be different/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows an error and stays open when the current password is wrong', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))
    const { onClose } = renderDialog()

    submitPasswords('wrong-pw', 'new-pw', 'new-pw')

    expect(await screen.findByRole('alert')).toHaveTextContent(/current password is incorrect/i)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without saving when cancelled', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { onClose } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))

    expect(onClose).toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})