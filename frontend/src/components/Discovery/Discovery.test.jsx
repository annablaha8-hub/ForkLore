import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import Discovery from './Discovery'

const alice = { id: 7, username: 'alice' }

// Builds a page of discovery results as the server returns it
function pageOf(items, { page = 0, totalPages = 1 } = {}) {
  return { items, page, size: 12, totalElements: items.length, totalPages }
}

const dragonStory = {
  id: 1,
  title: 'The Dragon Keep',
  description: 'A castle under siege',
  ownerUsername: 'bob',
  tags: ['fantasy'],
  updatedAt: '2026-11-01T10:00:00',
}

const availableTags = [
  { id: 1, name: 'fantasy' },
  { id: 2, name: 'horror' },
]

// Shows the current URL so tests can check what the page put there and where a card leads
function SearchProbe() {
  const location = useLocation()
  return (
    <>
      <p data-testid="search">{location.search}</p>
      <p data-testid="path">{location.pathname}</p>
    </>
  )
}

// Renders the discovery page for alice, starting at the given URL
function renderDiscovery(url = '/') {
  render(
    <AuthContext.Provider value={{ user: alice, setUser: vi.fn() }}>
      <MemoryRouter initialEntries={[url]}>
        <Discovery />
        <SearchProbe />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

// Stubs fetch: the tag list always answers with availableTags, and each story request is answered
// with the next response; an Error becomes a failed request. Returns the list of story requests.
function stubFetch(...responses) {
  const storyRequests = []
  const queue = [...responses]
  vi.stubGlobal('fetch', vi.fn((url) => {
    if (url === '/api/tags') {
      return Promise.resolve({ ok: true, json: async () => availableTags })
    }
    storyRequests.push(url)
    const response = queue.shift()
    return Promise.resolve(
      response instanceof Error
        ? { ok: false, status: 500 }
        : { ok: true, json: async () => response },
    )
  }))
  return { calls: storyRequests }
}

// Tests for the discovery page
describe('Discovery', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists public stories as cards with title, description, owner and tags', async () => {
    stubFetch(pageOf([dragonStory]))
    renderDiscovery()

    expect(screen.getByLabelText(/loading stories/i)).toBeInTheDocument()
    expect(await screen.findByText('The Dragon Keep')).toBeInTheDocument()
    expect(screen.getByText('A castle under siege')).toBeInTheDocument()
    expect(screen.getByText('by bob')).toBeInTheDocument()
    expect(within(screen.getByRole('link', { name: /the dragon keep/i })).getByText('fantasy'))
      .toBeInTheDocument()
    expect(screen.queryByLabelText(/loading stories/i)).not.toBeInTheDocument()
  })

  it('opens discovery help and preserves the filtered URL when dismissed', async () => {
    stubFetch(pageOf([dragonStory]))
    renderDiscovery('/?tags=fantasy')

    expect(await screen.findByText('The Dragon Keep')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Help' }))

    expect(await screen.findByRole('dialog', { name: 'Discover stories help' }))
      .toHaveTextContent(/search by story title or description/i)
    fireEvent.click(screen.getByRole('button', { name: 'Close help' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByTestId('search')).toHaveTextContent('?tags=fantasy')
    expect(screen.getByRole('button', { name: 'fantasy' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('sends a logged-out visitor from discovery to the home page', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(
      <AuthContext.Provider value={{ user: null, setUser: vi.fn() }}>
        <MemoryRouter initialEntries={['/discover']}>
          <Routes>
            <Route path="/discover" element={<Discovery />} />
            <Route path="/" element={<p>home page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    expect(screen.getByText('home page')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('opens the story viewer when the card itself is clicked', async () => {
    stubFetch(pageOf([dragonStory]))
    renderDiscovery()

    const card = await screen.findByRole('link', { name: /the dragon keep/i })
    expect(card).toHaveAttribute('href', '/stories/1/read')
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()

    fireEvent.click(card)
    expect(screen.getByTestId('path')).toHaveTextContent('/stories/1/read')
  })

  it('asks for the first page of public stories', async () => {
    const fetchMock = stubFetch(pageOf([dragonStory]))
    renderDiscovery()

    await screen.findByText('The Dragon Keep')
    expect(fetchMock.calls[0]).toBe('/api/stories?page=0&size=12')
  })

  it('loads the next page with the load more button and then stops offering it', async () => {
    const second = { ...dragonStory, id: 2, title: 'Space Harbor', ownerUsername: 'carol', tags: [] }
    const fetchMock = stubFetch(
      pageOf([dragonStory], { page: 0, totalPages: 2 }),
      pageOf([second], { page: 1, totalPages: 2 }),
    )
    renderDiscovery()

    fireEvent.click(await screen.findByRole('button', { name: /load more/i }))

    expect(await screen.findByText('Space Harbor')).toBeInTheDocument()
    expect(screen.getByText('The Dragon Keep')).toBeInTheDocument()
    expect(fetchMock.calls[1]).toBe('/api/stories?page=1&size=12')
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument()
  })

  it('shows an empty state when there are no stories', async () => {
    stubFetch(pageOf([]))
    renderDiscovery()

    expect(await screen.findByText(/no stories to discover yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument()
  })

  it('shows an error and can try again', async () => {
    stubFetch(new Error('boom'), pageOf([dragonStory]))
    renderDiscovery()

    expect(await screen.findByRole('alert')).toHaveTextContent(/request failed/i)
    expect(screen.queryByText(/no stories to discover yet/i)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findByText('The Dragon Keep')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the available tags as chips', async () => {
    stubFetch(pageOf([dragonStory]))
    renderDiscovery()

    expect(await screen.findByRole('button', { name: 'fantasy' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'horror' })).toBeInTheDocument()
  })

  it('narrows the stories when tags are selected and puts them in the URL', async () => {
    const fetchMock = stubFetch(pageOf([dragonStory]), pageOf([dragonStory]), pageOf([]))
    renderDiscovery()

    fireEvent.click(await screen.findByRole('button', { name: 'fantasy' }))
    await waitFor(() => expect(fetchMock.calls).toHaveLength(2))
    expect(fetchMock.calls[1]).toBe('/api/stories?page=0&size=12&tags=fantasy')
    expect(screen.getByTestId('search')).toHaveTextContent('?tags=fantasy')
    expect(screen.getByRole('button', { name: 'fantasy' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'horror' }))
    await waitFor(() => expect(fetchMock.calls).toHaveLength(3))
    expect(fetchMock.calls[2]).toBe('/api/stories?page=0&size=12&tags=fantasy&tags=horror')
    expect(await screen.findByText(/no stories match your search/i)).toBeInTheDocument()
  })

  it('restores the full list when the tags are cleared', async () => {
    const fetchMock = stubFetch(pageOf([]), pageOf([dragonStory]))
    renderDiscovery('/?tags=horror')

    expect(await screen.findByText(/no stories match your search/i)).toBeInTheDocument()
    expect(fetchMock.calls[0]).toBe('/api/stories?page=0&size=12&tags=horror')

    fireEvent.click(screen.getByRole('button', { name: /clear tags/i }))

    expect(await screen.findByText('The Dragon Keep')).toBeInTheDocument()
    expect(fetchMock.calls[1]).toBe('/api/stories?page=0&size=12')
    expect(screen.getByTestId('search')).toBeEmptyDOMElement()
    expect(screen.queryByRole('button', { name: /clear tags/i })).not.toBeInTheDocument()
  })

  it('starts with the tags found in the URL selected', async () => {
    stubFetch(pageOf([dragonStory]))
    renderDiscovery('/?tags=fantasy')

    expect(await screen.findByRole('button', { name: 'fantasy' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('searches as the user types, with one request after they pause', async () => {
    const fetchMock = stubFetch(pageOf([dragonStory]), pageOf([dragonStory]))
    renderDiscovery()
    await screen.findByText('The Dragon Keep')

    const searchBox = screen.getByLabelText(/search stories/i)
    fireEvent.change(searchBox, { target: { value: 'd' } })
    fireEvent.change(searchBox, { target: { value: 'dr' } })
    fireEvent.change(searchBox, { target: { value: 'drag' } })

    await waitFor(() => expect(fetchMock.calls).toHaveLength(2))
    expect(fetchMock.calls[1]).toBe('/api/stories?page=0&size=12&q=drag')
    expect(screen.getByTestId('search')).toHaveTextContent('?q=drag')
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(fetchMock.calls).toHaveLength(2)
  })

  it('does not search on every key press', async () => {
    const fetchMock = stubFetch(pageOf([dragonStory]))
    renderDiscovery()
    await screen.findByText('The Dragon Keep')

    fireEvent.change(screen.getByLabelText(/search stories/i), { target: { value: 'dr' } })

    expect(fetchMock.calls).toHaveLength(1)
  })

  it('shows a message when nothing matches the search', async () => {
    stubFetch(pageOf([dragonStory]), pageOf([]))
    renderDiscovery()
    await screen.findByText('The Dragon Keep')

    fireEvent.change(screen.getByLabelText(/search stories/i), { target: { value: 'zzz' } })

    expect(await screen.findByText(/no stories match your search/i)).toBeInTheDocument()
    expect(screen.queryByText('The Dragon Keep')).not.toBeInTheDocument()
  })

  it('shows the error message when the search fails', async () => {
    stubFetch(pageOf([dragonStory]), new Error('boom'))
    renderDiscovery()
    await screen.findByText('The Dragon Keep')

    fireEvent.change(screen.getByLabelText(/search stories/i), { target: { value: 'zzz' } })

    expect(await screen.findByRole('alert')).toHaveTextContent(/request failed/i)
  })

  it('combines the search text with the selected tags', async () => {
    const fetchMock = stubFetch(pageOf([dragonStory]), pageOf([dragonStory]), pageOf([dragonStory]))
    renderDiscovery()

    fireEvent.click(await screen.findByRole('button', { name: 'fantasy' }))
    await waitFor(() => expect(fetchMock.calls).toHaveLength(2))
    fireEvent.change(screen.getByLabelText(/search stories/i), { target: { value: 'dragon' } })

    await waitFor(() => expect(fetchMock.calls).toHaveLength(3))
    expect(fetchMock.calls[2]).toBe('/api/stories?page=0&size=12&q=dragon&tags=fantasy')
    expect(screen.getByTestId('search')).toHaveTextContent('?tags=fantasy&q=dragon')
  })

  it('starts with the search text found in the URL', async () => {
    const fetchMock = stubFetch(pageOf([dragonStory]))
    renderDiscovery('/?q=dragon')

    expect(screen.getByLabelText(/search stories/i)).toHaveValue('dragon')
    await screen.findByText('The Dragon Keep')
    expect(fetchMock.calls[0]).toBe('/api/stories?page=0&size=12&q=dragon')
  })
})
