import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import CollaboratorsDialog from './CollaboratorsDialog'
import { useCollaborators } from './useCollaborators'

const list = [
  { userId: 7, username: 'alice', role: 'OWNER' },
  { userId: 8, username: 'bob', role: 'EDITOR' },
]

function stubFetch(members) {
  const fetchMock = vi.fn((url, options = {}) => Promise.resolve({
    ok: true,
    status: options.method === 'DELETE' ? 204 : 200,
    json: async () => (options.method === 'POST' ? { userId: 9, username: 'carol', role: 'VIEWER' } : members),
  }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// The page owns the collaborator state and hands it to the dialog; this does the same.
function Harness() {
  const access = useCollaborators('3', true)
  return <CollaboratorsDialog open access={access} onClose={vi.fn()} onLeft={vi.fn()} />
}

function renderDialog(user) {
  render(
    <AuthContext.Provider value={{ user, setUser: vi.fn() }}>
      <Harness />
    </AuthContext.Provider>,
  )
}

describe('CollaboratorsDialog', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lets the owner add a collaborator', async () => {
    const fetchMock = stubFetch(list)
    renderDialog({ id: 7, username: 'alice' })

    fireEvent.change(await screen.findByLabelText(/^username/i), { target: { value: 'carol' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))

    await screen.findByRole('list', { name: /collaborators/i })
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/collaborators', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: 7, username: 'carol', role: 'EDITOR' }),
    })
  })

  it('shows no management controls to a non-owner, only a way to leave', async () => {
    stubFetch(list)
    renderDialog({ id: 8, username: 'bob' })

    const rows = within(await screen.findByRole('list', { name: /collaborators/i }))
    expect(await rows.findByRole('button', { name: /leave story/i })).toBeInTheDocument()
    expect(screen.queryByLabelText(/^username/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument()
  })
})