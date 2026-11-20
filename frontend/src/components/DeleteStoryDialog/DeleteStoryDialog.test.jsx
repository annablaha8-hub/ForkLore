import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import DeleteStoryDialog from './DeleteStoryDialog'

const story = { id: 3, title: 'Lighthouse', role: 'owner' }

// Renders the dialog open on the story, for a logged-in user, with spies for the callbacks
function renderDialog() {
  const onClose = vi.fn()
  const onDeleted = vi.fn()
  render(
    <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser: vi.fn() }}>
      <DeleteStoryDialog story={story} onClose={onClose} onDeleted={onDeleted} />
    </AuthContext.Provider>,
  )
  return { onClose, onDeleted }
}

// Tests for the delete confirmation dialog
describe('DeleteStoryDialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('names the story and warns that chapters go too', () => {
    renderDialog()

    expect(screen.getByText(/"Lighthouse" and all of its chapters will be deleted/i)).toBeInTheDocument()
  })

  it('deletes the story, then reports it and closes', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 })
    vi.stubGlobal('fetch', fetchMock)
    const { onClose, onDeleted } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(3))
    expect(onClose).toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users/7/stories/3',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('shows the error and stays open when the server refuses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))
    const { onClose, onDeleted } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/only the owner/i)
    expect(onDeleted).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without deleting when cancelled', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { onClose } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))

    expect(onClose).toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
