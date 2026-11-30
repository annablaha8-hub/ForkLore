import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import { openedDocuments, providers, seeds } from '../../test/fakeHocuspocus'
import StoryGraphPage from './StoryGraphPage'
import { reloadPage } from './reloadPage'

vi.mock('@hocuspocus/provider', () => import('../../test/fakeHocuspocus'))
vi.mock('./reloadPage', () => ({ reloadPage: vi.fn() }))

const alice = { id: 7, username: 'alice' }

const arrival = { id: 1, storyId: 3, title: 'Arrival', content: 'Opening text.' }
const tower = { id: 2, storyId: 3, title: 'Tower', content: 'Climbing text.' }
const climb = { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 }

const EDITOR_TEXT = 'Editor (can edit chapters and story details)'
const VIEWER_TEXT = 'Viewer (can read but cannot edit or comment)'

function renderPage() {
  render(
    <AuthContext.Provider value={{ user: alice, setUser: vi.fn() }}>
      <MemoryRouter initialEntries={['/stories/3']}>
        <Routes>
          <Route path="/stories/:storyId" element={<StoryGraphPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

/** Serves a two-chapter story. Every other request, such as the collaborator list, is a 404. */
function stubFetch() {
  vi.stubGlobal('fetch', vi.fn((url) => {
    const requestUrl = String(url)
    const respond = (body, status = 200) => Promise.resolve({
      ok: status < 400,
      status,
      json: async () => body,
    })
    if (requestUrl.endsWith('/graph')) {
      return respond({ nodes: [arrival, tower], edges: [climb] })
    }
    const nodeMatch = requestUrl.match(/\/nodes\/(\d+)$/)
    if (nodeMatch) {
      return respond([arrival, tower].find((node) => node.id === Number(nodeMatch[1])))
    }
    if (requestUrl.match(/\/stories\/\d+$/)) {
      return respond({ id: 3, title: 'Nice Story', startNodeId: 1 })
    }
    return respond(undefined, 404)
  }))
}

/** Sends what the collaboration server sends when someone's role changes. */
const sendAccessChange = (previousRole, role) => act(() => {
  providers.find((provider) => provider.name === 'story-3-live')
    .emitStateless({ type: 'access-changed', storyId: 3, previousRole, role })
})

const findPermissionsDialog = () => screen.findByRole('dialog', { name: /permissions changed/i })
const queryPermissionsDialog = () => screen.queryByRole('dialog', { name: /permissions changed/i })

describe('StoryGraphPage when the user\'s permissions change', () => {
  beforeEach(async () => {
    localStorage.clear()
    openedDocuments.length = 0
    providers.length = 0
    vi.mocked(reloadPage).mockClear()
    Object.assign(seeds, {
      'story-3-node-1': 'Opening text.',
      'story-3-node-2': 'Climbing text.',
    })
    stubFetch()
    renderPage()
    // The live connection is ready once the page has finished loading.
    await screen.findByLabelText(/^chapter title/i)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows nothing until the user\'s permissions change', () => {
    expect(queryPermissionsDialog()).not.toBeInTheDocument()
  })

  it('tells the user their old and new role when an editor becomes a viewer', async () => {
    sendAccessChange('EDITOR', 'VIEWER')

    const dialog = await findPermissionsDialog()
    expect(within(dialog).getByText(`Previous role: ${EDITOR_TEXT}`)).toBeInTheDocument()
    expect(within(dialog).getByText(`New role: ${VIEWER_TEXT}`)).toBeInTheDocument()
  })

  it('tells the user when they have been given more permissions', async () => {
    sendAccessChange('VIEWER', 'EDITOR')

    const dialog = await findPermissionsDialog()
    expect(within(dialog).getByText(`Previous role: ${VIEWER_TEXT}`)).toBeInTheDocument()
    expect(within(dialog).getByText(`New role: ${EDITOR_TEXT}`)).toBeInTheDocument()
  })

  it('prompts the user to refresh the page, and refreshes when they agree', async () => {
    sendAccessChange('EDITOR', 'VIEWER')

    const dialog = await findPermissionsDialog()
    expect(within(dialog).getByText(/refresh the page/i)).toBeInTheDocument()
    expect(reloadPage).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Refresh page' }))

    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  it('lets the user dismiss the prompt without refreshing', async () => {
    sendAccessChange('EDITOR', 'VIEWER')

    const dialog = await findPermissionsDialog()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Later' }))

    await waitFor(() => expect(queryPermissionsDialog()).not.toBeInTheDocument())
    expect(reloadPage).not.toHaveBeenCalled()
  })

  it('shows one prompt from the first old role to the latest role when changes pile up', async () => {
    sendAccessChange('EDITOR', 'COMMENTER')
    await findPermissionsDialog()

    sendAccessChange('COMMENTER', 'VIEWER')

    const dialog = await findPermissionsDialog()
    expect(within(dialog).getByText(`Previous role: ${EDITOR_TEXT}`)).toBeInTheDocument()
    expect(within(dialog).getByText(`New role: ${VIEWER_TEXT}`)).toBeInTheDocument()
    // The role in between is not mentioned.
    expect(within(dialog).queryByText(/commenter/i)).not.toBeInTheDocument()
  })

  it('closes the prompt when the user ends up back where they started', async () => {
    sendAccessChange('EDITOR', 'VIEWER')
    await findPermissionsDialog()

    sendAccessChange('VIEWER', 'EDITOR')

    await waitFor(() => expect(queryPermissionsDialog()).not.toBeInTheDocument())
  })

  it('does not prompt for other story events', async () => {
    act(() => {
      providers.find((provider) => provider.name === 'story-3-live')
        .emitStateless({ type: 'ping' })
    })

    // Wait longer than the 150ms debounce that graph events use, in case one was misread.
    await new Promise((resolve) => setTimeout(resolve, 200))

    expect(queryPermissionsDialog()).not.toBeInTheDocument()
  })
})
