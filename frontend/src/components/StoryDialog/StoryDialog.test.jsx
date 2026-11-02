import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import StoryDialog from './StoryDialog'

const story = { id: 3, title: 'Tale', description: 'About', status: 'DRAFT', role: 'owner' }

// Renders the dialog for a logged-in user. No story means create mode.
function renderDialog(props = {}) {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  render(
    <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser: vi.fn() }}>
      <StoryDialog open onClose={onClose} onSaved={onSaved} {...props} />
    </AuthContext.Provider>,
  )
  return { onClose, onSaved }
}

describe('StoryDialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('creating a story', () => {
    it('shows empty fields and the visibility choice, not the status', () => {
      renderDialog()

      expect(screen.getByRole('heading', { name: 'Create Story' })).toBeInTheDocument()
      expect(screen.getByLabelText(/title/i)).toBeRequired()
      expect(screen.getByLabelText(/title/i)).toHaveValue('')
      expect(screen.getByRole('combobox', { name: /visibility/i })).toBeInTheDocument()
      expect(screen.queryByRole('combobox', { name: /status/i })).not.toBeInTheDocument()
    })

    it('posts the story, then reports it and closes', async () => {
      const created = { id: 3, title: 'Tale', status: 'DRAFT', role: 'owner' }
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => created })
      vi.stubGlobal('fetch', fetchMock)
      const { onClose, onSaved } = renderDialog()

      fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Tale' } })
      fireEvent.change(screen.getByLabelText(/description/i), { target: { value: 'About' } })
      fireEvent.click(screen.getByRole('button', { name: /^create$/i }))

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(created))
      expect(onClose).toHaveBeenCalled()
      expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Tale', description: 'About', visibility: 'PRIVATE' }),
      })
    })

    it('shows an error and stays open when the server rejects the story', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }))
      const { onClose, onSaved } = renderDialog()

      fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Tale' } })
      fireEvent.click(screen.getByRole('button', { name: /^create$/i }))

      expect(await screen.findByRole('alert')).toHaveTextContent(/title/i)
      expect(onSaved).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()
    })
  })

  describe('editing a story', () => {
    it('starts with the story current values and shows the status, not the visibility', () => {
      renderDialog({ story })

      expect(screen.getByRole('heading', { name: 'Edit Story' })).toBeInTheDocument()
      expect(screen.getByLabelText(/title/i)).toHaveValue('Tale')
      expect(screen.getByLabelText(/description/i)).toHaveValue('About')
      expect(screen.getByRole('combobox', { name: /status/i })).toBeInTheDocument()
      expect(screen.queryByRole('combobox', { name: /visibility/i })).not.toBeInTheDocument()
    })

    it('saves the changes, reports the story and closes', async () => {
      const updated = { ...story, title: 'Renamed' }
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updated })
      vi.stubGlobal('fetch', fetchMock)
      const { onClose, onSaved } = renderDialog({ story })

      fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Renamed' } })
      fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated))
      expect(onClose).toHaveBeenCalled()
      expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories/3', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Renamed', description: 'About', status: 'DRAFT' }),
      })
    })

    it('shows an error and stays open when the server rejects the change', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))
      const { onClose, onSaved } = renderDialog({ story })

      fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

      expect(await screen.findByRole('alert')).toHaveTextContent(/permission/i)
      expect(onSaved).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()
    })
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