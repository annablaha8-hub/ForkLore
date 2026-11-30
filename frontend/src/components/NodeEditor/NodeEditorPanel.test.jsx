import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import NodeEditorPanel from './NodeEditorPanel'

vi.mock('@hocuspocus/provider', () => import('../../test/fakeHocuspocus'))

const baseEditor = {
  isLoading: false,
  loadError: '',
  title: 'Arrival',
  content: 'Opening text.',
  branches: [],
  setTitle: vi.fn(),
  setLabel: vi.fn(),
  setContent: vi.fn(),
  isDirty: false,
  isValid: true,
  bytes: 13,
  isSaving: false,
  saveError: '',
  save: vi.fn(),
  isContentSyncing: false,
  setContentSyncing: vi.fn(),
}

// The panel loads the chapter's comments, so answer that request with an empty list.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
    ok: true,
    status: 200,
    json: async () => [],
  })))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderPanel(overrides = {}) {
  render(
    <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser: vi.fn() }}>
      <NodeEditorPanel
        storyId={3}
        nodeId={1}
        editor={{ ...baseEditor, ...overrides }}
        username="alice"
      />
    </AuthContext.Provider>,
  )
}

describe('NodeEditorPanel', () => {
  it('shows Saving... while the chapter text has not reached the server', () => {
    renderPanel({ isContentSyncing: true })

    expect(screen.getByRole('status')).toHaveTextContent('Saving...')
  })

  it('shows All changes saved once the server has the text', async () => {
    renderPanel({ isContentSyncing: false })

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('All changes saved'),
    )
  })

  it('keeps showing Saving... while the text is still syncing, even after the delay', async () => {
    vi.useFakeTimers()
    renderPanel({ isContentSyncing: true })

    await vi.advanceTimersByTimeAsync(1000)

    expect(screen.getByRole('status')).toHaveTextContent('Saving...')
    vi.useRealTimers()
  })

  it('says the text is still saved when it is over the size limit', () => {
    renderPanel({ bytes: 65_540 })

    expect(screen.getByRole('alert')).toHaveTextContent(/still saved while you type/i)
    expect(screen.getByRole('alert')).toHaveTextContent('5 bytes')
  })
})