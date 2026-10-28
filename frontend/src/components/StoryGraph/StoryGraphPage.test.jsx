import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import StoryGraphPage from './StoryGraphPage'

const alice = { id: 7, username: 'alice' }

/**
 * Renders the StoryGraphPage component with the given user.
 * @param {Object} user - The user object to provide in the AuthContext.
 */
function renderPage(user = alice) {
  render(
    <AuthContext.Provider value={{ user, setUser: vi.fn() }}>
      <MemoryRouter initialEntries={[{ pathname: '/stories/3', state: { title: 'Nice Story' } }]}>
        <Routes>
          <Route path="/stories/:storyId" element={<StoryGraphPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

/**
 * Stubs the global fetch function to return predefined responses for nodes and edges.
 * @param {Object} options - The options for the fetch mock.
 * @param {Array} options.nodes - The nodes to return for GET requests to /nodes.
 * @param {Array} options.edges - The edges to return for GET requests to /edges.
 * @param {Object} options.created - The response to return for POST requests.
 * @param {Object} options.updated - The response to return for PUT requests.
 * @param {Object} options.connected - The response to return for POST requests to /edges.
 * @returns The fetch mock function.
 */
function stubFetch({
  nodes = [],
  edges = [],
  created,
  updated,
  connected,
  failure,
  ok = true,
  status = 200,
} = {}) {
  const fetchMock = vi.fn((url, options = {}) => {
    const isEdges = String(url).includes('/edges')
    if (
      failure
      && options.method === failure.method
      && (!failure.path || String(url).includes(failure.path))
    ) {
      return Promise.resolve({ ok: false, status: failure.status ?? 500 })
    }
    if (options.method === 'DELETE') {
      return Promise.resolve({ ok, status: 204 })
    }
    const body = options.method === 'PUT'
      ? updated
      : options.method === 'POST'
        ? isEdges ? connected : created
        : isEdges ? edges : nodes
    return Promise.resolve({
      ok,
      status,
      json: async () => body,
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('StoryGraphPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the story title and a way back to the story list', async () => {
    stubFetch()
    renderPage()

    expect(screen.getByRole('heading', { name: 'Nice Story' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to stories/i })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: /your stories/i })).toHaveAttribute('href', '/')
    expect(screen.getByRole('button', { name: /open account menu/i })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /add opening chapter/i })).toBeInTheDocument()
  })

  it('offers log in when nobody is logged in', async () => {
    stubFetch()
    renderPage(null)

    expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('button', { name: /open account menu/i })).not.toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /add opening chapter/i })).toBeInTheDocument()
  })

  it('draws the loaded chapters without their content', async () => {
    stubFetch({
      nodes: [
        { id: 1, title: 'Arrival', content: 'Hidden opening.' },
        { id: 2, title: 'Tower', content: 'Hidden climb.' },
      ],
      edges: [{ id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 }],
    })
    renderPage()

    expect(await screen.findByText('Arrival')).toBeInTheDocument()
    expect(screen.getByText('Tower')).toBeInTheDocument()
    expect(screen.getByText('Climb')).toBeInTheDocument()
    expect(screen.getByText('Start')).toBeInTheDocument()
    expect(screen.queryByText(/hidden/i)).not.toBeInTheDocument()
  })

  it('explains the start, leaf-deletion, and existing-connection constraints', async () => {
    stubFetch({
      nodes: [{ id: 1, title: 'Arrival' }, { id: 2, title: 'Tower' }],
      edges: [{ id: 10, fromNodeId: 1, toNodeId: 2 }],
    })
    renderPage()

    expect(await screen.findByText(/start chapter cannot be deleted/i)).toBeInTheDocument()
    expect(screen.getByText(/only leaf chapters can be deleted/i)).toBeInTheDocument()
    expect(screen.getByText(/destination that already has an incoming choice/i)).toBeInTheDocument()

    const towerCard = screen.getByText('Tower').closest('article')
    fireEvent.click(within(towerCard).getByRole('button', { name: /connect from tower/i }))
    expect(screen.getByText(/choose a different chapter that already has an incoming choice/i))
      .toBeInTheDocument()
  })

  it('shows the load error', async () => {
    stubFetch({ ok: false, status: 404 })
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Story not found.')
  })

  it('adds the opening chapter from the empty story', async () => {
    stubFetch({
      created: { node: { id: 8, title: 'Arrival', content: '' }, edge: null },
    })
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /add opening chapter/i }))
    fireEvent.change(screen.getByLabelText(/chapter title/i), { target: { value: 'Arrival' } })
    fireEvent.click(screen.getByRole('button', { name: /add chapter/i }))

    expect(await screen.findByText('Arrival')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /add opening chapter/i })).not.toBeInTheDocument()
  })

  it('adds a branch from the selected chapter', async () => {
    stubFetch({
      nodes: [{ id: 1, title: 'Arrival', content: '' }],
      created: {
        node: { id: 2, title: 'Tower', content: '' },
        edge: { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 },
      },
    })
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /add branch/i }))
    expect(screen.getByRole('heading', { name: 'Add a branch' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/choice text/i), { target: { value: 'Climb' } })
    fireEvent.change(screen.getByLabelText(/chapter title/i), { target: { value: 'Tower' } })
    fireEvent.click(screen.getByRole('button', { name: /add chapter/i }))

    expect(await screen.findByText('Tower')).toBeInTheDocument()
    expect(screen.getByText('Climb')).toBeInTheDocument()
  })

  it('edits only a chapter title', async () => {
    const updated = { id: 2, title: 'High Tower', content: 'Old.' }
    const fetchMock = stubFetch({
      nodes: [{ id: 1, title: 'Arrival', content: '' }, { id: 2, title: 'Tower', content: 'Old.' }],
      edges: [{ id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb' }],
      updated,
    })
    renderPage()

    await screen.findByText('Tower')
    const towerCard = screen.getByText('Tower').closest('article')
    fireEvent.click(within(towerCard).getByRole('button', { name: /edit/i }))
    expect(screen.getByLabelText(/chapter title/i)).toHaveValue('Tower')
    expect(screen.queryByLabelText(/chapter content/i)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/chapter title/i), { target: { value: 'High Tower' } })
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByText('High Tower')).toBeInTheDocument()
    expect(screen.getByText('High Tower').closest('article')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/2', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ title: 'High Tower', content: 'Old.' }),
    }))
    expect(screen.queryByRole('heading', { name: 'Edit chapter' })).not.toBeInTheDocument()
  })

  it('shows an edit error and keeps the chapter unchanged when saving fails', async () => {
    stubFetch({
      nodes: [{ id: 1, title: 'Arrival', content: '' }, { id: 2, title: 'Tower', content: 'Keep.' }],
      edges: [{ id: 10, fromNodeId: 1, toNodeId: 2 }],
      failure: { method: 'PUT', path: '/nodes/2' },
    })
    renderPage()

    await screen.findByText('Tower')
    fireEvent.click(within(screen.getByText('Tower').closest('article'))
      .getByRole('button', { name: /edit chapter tower/i }))
    fireEvent.change(screen.getByLabelText(/chapter title/i), { target: { value: 'Changed' } })
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed with status 500.')
    expect(screen.getByText('Tower')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Edit chapter' })).toBeInTheDocument()
  })

  it('confirms deletion of a leaf chapter and updates the graph', async () => {
    stubFetch({
      nodes: [{ id: 1, title: 'Arrival', content: '' }, { id: 2, title: 'Tower', content: '' }],
      edges: [{ id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb' }],
    })
    renderPage()

    await screen.findByText('Tower')
    const towerCard = screen.getByText('Tower').closest('article')
    fireEvent.click(within(towerCard).getByRole('button', { name: /delete chapter tower/i }))
    expect(screen.getByRole('heading', { name: /delete chapter/i })).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /delete chapter/i }))
    })

    expect(screen.queryByText('Tower')).not.toBeInTheDocument()
    expect(screen.getByText('Arrival')).toBeInTheDocument()
  })

  it('shows a delete error and keeps the leaf when deletion fails', async () => {
    stubFetch({
      nodes: [{ id: 1, title: 'Arrival' }, { id: 2, title: 'Tower' }],
      edges: [{ id: 10, fromNodeId: 1, toNodeId: 2 }],
      failure: { method: 'DELETE', path: '/nodes/2' },
    })
    renderPage()

    await screen.findByText('Tower')
    fireEvent.click(within(screen.getByText('Tower').closest('article'))
      .getByRole('button', { name: /delete chapter tower/i }))
    fireEvent.click(screen.getByRole('button', { name: /delete chapter/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed with status 500.')
    expect(screen.getByText('Tower')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /delete chapter/i })).toBeInTheDocument()
  })

  it('connects existing chapters when the destination already has an incoming choice', async () => {
    stubFetch({
      nodes: [
        { id: 1, title: 'Arrival', content: '' },
        { id: 2, title: 'Tower', content: '' },
        { id: 3, title: 'Cellar', content: '' },
      ],
      edges: [
        { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb' },
        { id: 11, fromNodeId: 1, toNodeId: 3, label: 'Descend' },
      ],
      connected: { id: 12, fromNodeId: 2, toNodeId: 3, label: 'Return', displayOrder: 0 },
    })
    renderPage()

    await screen.findByText('Tower')
    const towerCard = screen.getByText('Tower').closest('article')
    fireEvent.click(within(towerCard).getByRole('button', { name: /connect/i }))
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /destination chapter/i }))
    fireEvent.click(await screen.findByRole('option', { name: 'Cellar' }))
    fireEvent.change(screen.getByLabelText(/choice text/i), { target: { value: 'Return' } })
    fireEvent.click(screen.getByRole('button', { name: /connect chapters/i }))

    expect(await screen.findByText('Return')).toBeInTheDocument()
  })

  it('shows a connection error and leaves edges unchanged when connecting fails', async () => {
    stubFetch({
      nodes: [
        { id: 1, title: 'Arrival' },
        { id: 2, title: 'Tower' },
        { id: 3, title: 'Cellar' },
      ],
      edges: [
        { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb' },
        { id: 11, fromNodeId: 1, toNodeId: 3, label: 'Descend' },
      ],
      failure: { method: 'POST', path: '/edges' },
    })
    renderPage()

    await screen.findByText('Tower')
    fireEvent.click(within(screen.getByText('Tower').closest('article'))
      .getByRole('button', { name: /connect from tower/i }))
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /destination chapter/i }))
    fireEvent.click(await screen.findByRole('option', { name: 'Cellar' }))
    fireEvent.change(screen.getByLabelText(/choice text/i), { target: { value: 'Return' } })
    fireEvent.click(screen.getByRole('button', { name: /connect chapters/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed with status 500.')
    expect(screen.queryByText('Return')).not.toBeInTheDocument()
    expect(screen.getByText('Climb')).toBeInTheDocument()
    expect(screen.getByText('Descend')).toBeInTheDocument()
  })
})
