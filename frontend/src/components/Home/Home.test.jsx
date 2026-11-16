import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import Home from './Home'

const alice = { id: 7, username: 'alice' }

// Renders Home for the given user (null means logged out)
function renderHome(user) {
  render(
    <AuthContext.Provider value={{ user, setUser: vi.fn() }}>
      <MemoryRouter>
        <Home />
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

// Tests for the home page
describe('Home', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the logo with log in and create account links when logged out', () => {
    const fetchMock = stubFetch()
    renderHome(null)

    expect(screen.getByAltText(/forklore logo/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: /create account/i })).toHaveAttribute('href', '/signup')
    expect(screen.queryByRole('button', { name: /create story/i })).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('welcomes the user and lists their stories', async () => {
    stubFetch({ stories: [{ id: 1, title: 'Lighthouse', role: 'owner', status: 'PUBLISHED', visibility: 'PUBLIC' }] })
    renderHome(alice)

    expect(screen.getByText('Welcome alice')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /lighthouse/i })).toHaveAttribute('href', '/stories/1')
    expect(screen.getByRole('button', { name: '+ Create Story' })).toBeInTheDocument()
  })

  it('puts the user menu in the header and no navigation bar on the page', async () => {
    stubFetch()
    renderHome(alice)

    expect(screen.getByRole('button', { name: /open account menu/i })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'ForkLore' })).not.toBeInTheDocument()
    expect(await screen.findByText(/no stories yet/i)).toBeInTheDocument()
  })

  it('tells a user with no stories how to start', async () => {
    stubFetch({ stories: [] })
    renderHome(alice)

    expect(await screen.findByText(/no stories yet/i)).toBeInTheDocument()
  })

  it('opens the form from the button and shows the new story afterwards', async () => {
    stubFetch({
      created: { id: 9, title: 'Fresh tale', role: 'owner', status: 'DRAFT', visibility: 'PRIVATE' },
    })
    renderHome(alice)

    fireEvent.click(screen.getByRole('button', { name: '+ Create Story' }))
    fireEvent.change(await screen.findByLabelText(/title/i), { target: { value: 'Fresh tale' } })
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText('Fresh tale')).toBeInTheDocument()
  })

  it('opens the edit form from the story menu', async () => {
    stubFetch({ stories: [{ id: 1, title: 'Lighthouse', role: 'owner', status: 'DRAFT', visibility: 'PRIVATE' }] })
    renderHome(alice)

    fireEvent.click(await screen.findByRole('button', { name: /options for lighthouse/i }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))

    expect(await screen.findByRole('heading', { name: 'Edit Story' })).toBeInTheDocument()
    expect(screen.getByLabelText(/title/i)).toHaveValue('Lighthouse')
  })

  it('removes a story after the owner confirms the delete', async () => {
    const fetchMock = stubFetch({
      stories: [
        { id: 1, title: 'Lighthouse', role: 'owner', status: 'DRAFT', visibility: 'PRIVATE' },
        { id: 2, title: 'Harbor', role: 'owner', status: 'DRAFT', visibility: 'PRIVATE' },
      ],
    })
    renderHome(alice)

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
    renderHome(alice)

    expect(await screen.findByRole('link', { name: /lighthouse/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /options for lighthouse/i })).not.toBeInTheDocument()
  })
})
