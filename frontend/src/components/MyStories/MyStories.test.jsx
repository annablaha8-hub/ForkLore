import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import MyStories from './MyStories'

const alice = { id: 7, username: 'alice' }

// Renders the My stories page for the given user
function renderMyStories(user) {
  render(
    <AuthContext.Provider value={{ user, setUser: vi.fn() }}>
      <MemoryRouter initialEntries={['/my-stories']}>
        <Routes>
          <Route path="/my-stories" element={<MyStories />} />
          <Route path="/" element={<p>home page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

// Stubs fetch so the story list returns stories, story creation returns created, and a delete
// succeeds with no body
function stubFetch({ stories = [], created } = {}) {
  const fetchMock = vi.fn((url, options = {}) =>
    Promise.resolve(options.method === 'DELETE'
      ? { ok: true, status: 204 }
      : { ok: true, json: async () => (options.method === 'POST' ? created : stories) }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// Tests for the my stories page
describe('MyStories', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends a logged-out visitor to the home page', () => {
    const fetchMock = stubFetch()
    renderMyStories(null)

    expect(screen.getByText('home page')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('lists the stories the user owns or edits', async () => {
    stubFetch({ stories: [{ id: 1, title: 'Lighthouse', role: 'owner', status: 'PUBLISHED', visibility: 'PUBLIC' }] })
    renderMyStories(alice)

    expect(screen.getByRole('heading', { name: 'My stories' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /lighthouse/i })).toHaveAttribute('href', '/stories/1')
    expect(screen.getByRole('link', { name: /^read$/i })).toHaveAttribute('href', '/stories/1/read')
    expect(screen.getByRole('button', { name: 'Create story' })).toBeInTheDocument()
  })

  it('opens My stories help and keeps the story list available after closing', async () => {
    stubFetch({
      stories: [{ id: 1, title: 'Lighthouse', role: 'owner', status: 'PUBLISHED', visibility: 'PUBLIC' }],
    })
    renderMyStories(alice)

    expect(await screen.findByRole('link', { name: /lighthouse/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Help' }))

    expect(await screen.findByRole('dialog', { name: 'My stories help' }))
      .toHaveTextContent(/lists stories you own/i)
    fireEvent.click(screen.getByRole('button', { name: 'Close help' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: /lighthouse/i })).toBeInTheDocument()
  })

  it('has a header with the user menu and links to discovery and the home page', async () => {
    stubFetch()
    renderMyStories(alice)

    expect(screen.getByRole('button', { name: /open account menu/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Discover' })).toHaveAttribute('href', '/discover')
    expect(screen.getByRole('link', { name: 'My stories' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: /forklore home/i })).toHaveAttribute('href', '/')
    expect(await screen.findByText(/no stories yet/i)).toBeInTheDocument()
  })

  it('tells a user with no stories how to start', async () => {
    stubFetch({ stories: [] })
    renderMyStories(alice)

    expect(await screen.findByText(/no stories yet/i)).toBeInTheDocument()
  })

  it('opens the form from the button and shows the new story afterwards', async () => {
    stubFetch({
      created: { id: 9, title: 'Fresh tale', role: 'owner', status: 'DRAFT', visibility: 'PRIVATE' },
    })
    renderMyStories(alice)

    fireEvent.click(screen.getByRole('button', { name: 'Create story' }))
    fireEvent.change(await screen.findByLabelText(/title/i), { target: { value: 'Fresh tale' } })
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText('Fresh tale')).toBeInTheDocument()
  })

  it('shows the tags of each story on its card', async () => {
    stubFetch({
      stories: [{
        id: 1, title: 'Lighthouse', role: 'owner', status: 'PUBLISHED', visibility: 'PUBLIC',
        tags: ['horror', 'mystery'],
      }],
    })
    renderMyStories(alice)

    expect(await screen.findByText('horror')).toBeInTheDocument()
    expect(screen.getByText('mystery')).toBeInTheDocument()
  })

  it('opens the edit form from the story menu', async () => {
    stubFetch({ stories: [{ id: 1, title: 'Lighthouse', role: 'owner', status: 'DRAFT', visibility: 'PRIVATE' }] })
    renderMyStories(alice)

    fireEvent.click(await screen.findByRole('button', { name: /options for lighthouse/i }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))

    expect(await screen.findByRole('heading', { name: 'Edit story' })).toBeInTheDocument()
    expect(screen.getByLabelText(/title/i)).toHaveValue('Lighthouse')
  })

  it('removes a story after the owner confirms the delete', async () => {
    const fetchMock = stubFetch({
      stories: [
        { id: 1, title: 'Lighthouse', role: 'owner', status: 'DRAFT', visibility: 'PRIVATE' },
        { id: 2, title: 'Harbor', role: 'owner', status: 'DRAFT', visibility: 'PRIVATE' },
      ],
    })
    renderMyStories(alice)

    fireEvent.click(await screen.findByRole('button', { name: /options for lighthouse/i }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))

    // Text queries, because the dialog hides the page from role queries while it closes
    await waitFor(() => expect(screen.queryByText('Lighthouse')).not.toBeInTheDocument())
    expect(screen.getByText('Harbor')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users/7/stories/1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('shows no story menu to a viewer', async () => {
    stubFetch({ stories: [{ id: 1, title: 'Lighthouse', role: 'viewer', status: 'DRAFT', visibility: 'PRIVATE' }] })
    renderMyStories(alice)

    expect(await screen.findByRole('link', { name: /lighthouse/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /options for lighthouse/i })).not.toBeInTheDocument()
  })
})
