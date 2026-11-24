import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import ChangeUsernameDialog from './ChangeUsernameDialog'

// Renders the dialog for a logged-in user, with spies for the callbacks
function renderDialog() {
  const onClose = vi.fn()
  const onUpdated = vi.fn()
  const setUser = vi.fn()
  render(
    <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser }}>
      <ChangeUsernameDialog open onClose={onClose} onUpdated={onUpdated} />
    </AuthContext.Provider>,
  )
  return { onClose, onUpdated, setUser }
}

// Types a new username and submits the form
function submitUsername(value) {
  fireEvent.change(screen.getByLabelText(/new username/i), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))
}

// Tests for the change username dialog
describe('ChangeUsernameDialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('requires a username', () => {
    renderDialog()

    expect(screen.getByLabelText(/new username/i)).toBeRequired()
  })

  it('sends the change, updates the user and closes', async () => {
    const updated = { id: 7, username: 'alicia', email: 'a@x.com' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updated })
    vi.stubGlobal('fetch', fetchMock)
    const { onClose, onUpdated, setUser } = renderDialog()

    submitUsername('alicia')

    await waitFor(() => expect(setUser).toHaveBeenCalledWith(updated))
    expect(onUpdated).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/username', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alicia' }),
    })
  })

  it('does not send anything when the username is unchanged', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderDialog()

    submitUsername('alice')

    expect(screen.getByRole('alert')).toHaveTextContent(/must be different/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows an error and stays open when the username is taken', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 409 }))
    const { onClose, setUser } = renderDialog()

    submitUsername('bob')

    expect(await screen.findByRole('alert')).toHaveTextContent(/already taken/i)
    expect(setUser).not.toHaveBeenCalled()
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