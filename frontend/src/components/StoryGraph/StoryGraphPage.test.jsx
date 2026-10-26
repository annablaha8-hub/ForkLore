import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import StoryGraphPage from './StoryGraphPage'

const alice = { id: 7, username: 'alice' }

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

function stubFetch({ nodes = [], edges = [], created, ok = true, status = 200 } = {}) {
  vi.stubGlobal('fetch', vi.fn((url, options = {}) => {
    const body = options.method === 'POST'
      ? created
      : String(url).includes('/edges') ? edges : nodes
    return Promise.resolve({
      ok,
      status,
      json: async () => body,
    })
  }))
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
})
