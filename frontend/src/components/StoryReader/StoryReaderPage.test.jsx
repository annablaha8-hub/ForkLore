import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import StoryReaderPage from './StoryReaderPage'

const alice = { id: 7, username: 'alice' }

const story = { id: 3, title: 'Nice Story', startNodeId: 1 }
const chapters = {
  1: { id: 1, storyId: 3, title: 'The Arrival', content: 'You reach the **old** gate.' },
  2: { id: 2, storyId: 3, title: 'Tower', content: 'You climb the stairs.' },
  3: { id: 3, storyId: 3, title: 'Cellar', content: '' },
}
const nodes = Object.values(chapters).map(({ id, title }) => ({ id, title }))
// Out of order on purpose: the reader sorts choices by displayOrder.
const edges = [
  { id: 11, fromNodeId: 1, toNodeId: 3, label: 'Go down to the cellar', displayOrder: 1 },
  { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 },
]

/** Shows the current URL so tests can check which chapter is open. */
function LocationProbe() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname + location.search}</p>
}

function renderReader({ user = alice, path = '/stories/3/read' } = {}) {
  render(
    <AuthContext.Provider value={{ user, setUser: vi.fn() }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/stories/:storyId/read" element={<><StoryReaderPage /><LocationProbe /></>} />
          <Route path="/" element={<p>Story list</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

// Answers the story, graph and chapter requests. failPath makes requests containing it fail.
function stubFetch({ graph = { nodes, edges }, failPath } = {}) {
  const fetchMock = vi.fn((url) => {
    const path = String(url)
    const respond = (body, status = 200) => Promise.resolve({
      ok: status < 400,
      status,
      json: async () => body,
    })
    if (failPath && path.includes(failPath)) {
      return respond(undefined, 404)
    }
    if (path.endsWith('/graph')) {
      return respond(graph)
    }
    const chapterMatch = path.match(/\/nodes\/(\d+)$/)
    if (chapterMatch) {
      return respond(chapters[chapterMatch[1]])
    }
    return respond(story)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('StoryReaderPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens the story at its opening chapter and shows the formatted text', async () => {
    const fetchMock = stubFetch()
    renderReader()

    expect(await screen.findByRole('heading', { name: 'The Arrival' })).toBeInTheDocument()
    expect(screen.getByText('old').tagName).toBe('STRONG')
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/1', expect.anything())
  })

  it('shows a button for each choice, in display order', async () => {
    stubFetch()
    renderReader()

    const navigation = await screen.findByRole('navigation', { name: 'Choices' })
    const choices = within(navigation)
    expect(choices.getAllByRole('button').map((button) => button.textContent))
      .toEqual(['Climb', 'Go down to the cellar'])
    const chapter = screen.getByRole('heading', { name: 'The Arrival' }).closest('article')
    expect(chapter.compareDocumentPosition(navigation) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(chapter.closest('.reader-scroll')).toContainElement(navigation)
  })

  it('opens the chapter a choice leads to and records it in the URL', async () => {
    const fetchMock = stubFetch()
    renderReader()

    fireEvent.click(await screen.findByRole('button', { name: 'Climb' }))

    expect(await screen.findByRole('heading', { name: 'Tower' })).toBeInTheDocument()
    expect(screen.getByText('You climb the stairs.')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/stories/3/read?node=2')
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/2', expect.anything())
  })

  it('opens the chapter named in the URL', async () => {
    stubFetch()
    renderReader({ path: '/stories/3/read?node=2' })

    expect(await screen.findByRole('heading', { name: 'Tower' })).toBeInTheDocument()
  })

  it('names a choice without text after the chapter it leads to', async () => {
    stubFetch({ graph: { nodes, edges: [{ ...edges[1], label: null }] } })
    renderReader()

    expect(await screen.findByRole('button', { name: 'Go to Tower' })).toBeInTheDocument()
  })

  it('ends a chapter with no choices, and can start over from the opening chapter', async () => {
    stubFetch()
    renderReader({ path: '/stories/3/read?node=3' })

    expect(await screen.findByText('The End')).toBeInTheDocument()
    expect(screen.getByText('This chapter has no text yet.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Choices' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Read again' }))
    expect(await screen.findByRole('heading', { name: 'The Arrival' })).toBeInTheDocument()
  })

  it('tells the reader when the story has no chapters', async () => {
    stubFetch({ graph: { nodes: [], edges: [] } })
    renderReader()

    expect(await screen.findByText('This story has no chapters yet.')).toBeInTheDocument()
  })

  it('shows an error when the story cannot be loaded', async () => {
    stubFetch({ failPath: '/graph' })
    renderReader()

    expect(await screen.findByRole('alert')).toHaveTextContent('Story not found.')
  })

  it('shows an error when a chapter cannot be loaded', async () => {
    stubFetch({ failPath: '/nodes/1' })
    renderReader()

    expect(await screen.findByRole('alert')).toHaveTextContent('Chapter not found.')
  })

  it('has a home bar that leads back to the story list', async () => {
    stubFetch()
    renderReader()

    await screen.findByRole('heading', { name: 'The Arrival' })
    const banner = screen.getByRole('banner')
    expect(banner).toHaveTextContent('Nice Story')
    expect(within(banner).getByRole('button', { name: 'open account menu' })).toBeInTheDocument()
    fireEvent.click(within(banner).getByRole('link', { name: 'Stories' }))
    expect(await screen.findByText('Story list')).toBeInTheDocument()
  })

  it('switches between light and dark mode', async () => {
    stubFetch()
    renderReader()

    await screen.findByRole('heading', { name: 'The Arrival' })
    fireEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
    expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Light mode' }))
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
  })

  it('changes the text size within its limits', async () => {
    stubFetch()
    renderReader()

    const text = (await screen.findByText('old')).closest('.reader-scroll')
    const larger = screen.getByRole('button', { name: 'Larger text' })
    const smaller = screen.getByRole('button', { name: 'Smaller text' })

    fireEvent.click(larger)
    expect(text.style.getPropertyValue('--reader-text-scale')).toBe('1.15')

    fireEvent.click(smaller)
    fireEvent.click(smaller)
    expect(text.style.getPropertyValue('--reader-text-scale')).toBe('0.85')
    expect(smaller).toBeDisabled()

    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(larger)
    }
    expect(larger).toBeDisabled()
  })

  it('shows bookmarks as not available yet', async () => {
    stubFetch()
    renderReader()

    await screen.findByRole('heading', { name: 'The Arrival' })
    expect(screen.getByRole('button', { name: 'Bookmark' })).toBeDisabled()
  })

  it('asks a logged-out visitor to log in instead of loading the story', () => {
    const fetchMock = stubFetch()
    renderReader({ user: null })

    expect(screen.getByText('Log in to read this story.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
