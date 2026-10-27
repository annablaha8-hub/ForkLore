import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import EditStoryDialog from './EditStoryDialog'

const story = { id: 3, title: 'Tale', description: 'About', status: 'DRAFT', role: 'owner' }

function renderDialog() {
  const onClose = vi.fn()
  const onUpdated = vi.fn()
  render(
    <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser: vi.fn() }}>
      <EditStoryDialog open story={story} onClose={onClose} onUpdated={onUpdated} />
    </AuthContext.Provider>,
  )
  return { onClose, onUpdated }
}

describe('EditStoryDialog', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('starts with the story current values', () => {
    renderDialog()

    expect(screen.getByLabelText(/title/i)).toHaveValue('Tale')
    expect(screen.getByLabelText(/description/i)).toHaveValue('About')
  })

  it('saves the changes, reports the story and closes', async () => {
    const updated = { ...story, title: 'Renamed' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updated })
    vi.stubGlobal('fetch', fetchMock)
    const { onClose, onUpdated } = renderDialog()

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Renamed' } })
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated))
    expect(onClose).toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories/3', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Renamed', description: 'About', status: 'DRAFT' }),
    })
  })

  it('shows an error and stays open when the server rejects the change', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))
    const { onClose, onUpdated } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/permission/i)
    expect(onUpdated).not.toHaveBeenCalled()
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