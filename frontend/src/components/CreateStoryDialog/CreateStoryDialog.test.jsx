import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import CreateStoryDialog from './CreateStoryDialog'

// Renders the dialog for a logged-in user, with spies for the callbacks
function renderDialog() {
  const onClose = vi.fn()
  const onCreated = vi.fn()
  render(
    <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser: vi.fn() }}>
      <CreateStoryDialog open onClose={onClose} onCreated={onCreated} />
    </AuthContext.Provider>,
  )
  return { onClose, onCreated }
}

// Tests for the create story dialog
describe('CreateStoryDialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('requires a title', () => {
    renderDialog()

    expect(screen.getByLabelText(/title/i)).toBeRequired()
  })

  it('posts the story, then reports it and closes', async () => {
    const created = { id: 3, title: 'Tale', status: 'DRAFT', role: 'owner' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => created })
    vi.stubGlobal('fetch', fetchMock)
    const { onClose, onCreated } = renderDialog()

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Tale' } })
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: 'About' } })
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created))
    expect(onClose).toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Tale', description: 'About', visibility: 'PRIVATE' }),
    })
  })

  it('shows an error and stays open when the server rejects the story', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }))
    const { onClose, onCreated } = renderDialog()

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Tale' } })
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/title/i)
    expect(onCreated).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without saving when cancelled', () => {
    const { onClose } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))

    expect(onClose).toHaveBeenCalled()
  })
})
