import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import UserSettingsProviders from '../../preferences/UserSettingsProviders'
import StoryReaderPage from './StoryReaderPage'
import { lineMarkerBox, readTopLine, scrollToLine } from './topLine'

// jsdom does no layout, so the line measuring is replaced; topLine.test.js covers it.
vi.mock('./topLine', () => ({
  readTopLine: vi.fn(() => ({ blockIndex: 2, charOffset: 40 })),
  scrollToLine: vi.fn(),
  lineMarkerBox: vi.fn(() => ({ top: 120, left: 8, height: 24 })),
}))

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
      <UserSettingsProviders>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/stories/:storyId/read" element={<><StoryReaderPage /><LocationProbe /></>} />
            <Route path="/" element={<p>Story list</p>} />
          </Routes>
        </MemoryRouter>
      </UserSettingsProviders>
    </AuthContext.Provider>,
  )
}

// Answers the story, graph, chapter and bookmark requests. bookmark is the saved bookmark, or null
// for none. failPath makes requests containing it fail.
function stubFetch({ graph = { nodes, edges }, bookmark = null, failPath } = {}) {
  const fetchMock = vi.fn((url, options = {}) => {
    const path = String(url)
    const respond = (body, status = 200) => Promise.resolve({
      ok: status < 400,
      status,
      json: async () => body,
    })
    if (failPath && path.includes(failPath)) {
      return respond(undefined, 404)
    }
    if (path.endsWith('/bookmark')) {
      if (options.method === 'PUT') {
        return respond({ storyId: 3, ...JSON.parse(options.body) })
      }
      return options.method !== 'DELETE' && bookmark ? respond(bookmark) : respond(undefined, 204)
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

/** Opens the bookmark menu and returns its items. */
function openBookmarkMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Bookmark' }))
  return within(screen.getByRole('menu'))
}

describe('StoryReaderPage', () => {
  beforeEach(() => {
    window.localStorage.removeItem('forklore.mode.7')
    window.localStorage.removeItem('forklore.mode.anonymous')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('opens the story at its opening chapter and shows the formatted text', async () => {
    const fetchMock = stubFetch()
    renderReader()

    expect(await screen.findByRole('heading', { name: 'The Arrival' })).toBeInTheDocument()
    expect(screen.getByText('old').tagName).toBe('STRONG')
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/1', expect.anything())
  })

  it('opens reader help and preserves the chapter URL when dismissed', async () => {
    stubFetch()
    renderReader({ path: '/stories/3/read?node=2' })

    expect(await screen.findByRole('heading', { name: 'Tower' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Help' }))

    expect(await screen.findByRole('dialog', { name: 'Nice Story help' }))
      .toHaveTextContent(/read one chapter at a time/i)
    fireEvent.click(screen.getByRole('button', { name: 'Close help' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { name: 'Tower' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/stories/3/read?node=2')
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

  it('opens in the color mode chosen on the settings page', async () => {
    window.localStorage.setItem('forklore.mode.7', 'dark')
    stubFetch()
    renderReader()

    await screen.findByRole('heading', { name: 'The Arrival' })
    expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
  })

  it('switches mode only for this visit and leaves the settings choice alone', async () => {
    window.localStorage.setItem('forklore.mode.7', 'light')
    stubFetch()
    renderReader()

    await screen.findByRole('heading', { name: 'The Arrival' })
    fireEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
    expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
    expect(window.localStorage.getItem('forklore.mode.7')).toBe('light')

    fireEvent.click(screen.getByRole('button', { name: 'Light mode' }))
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
    expect(window.localStorage.getItem('forklore.mode.7')).toBe('light')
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

  it('marks the bookmarked word when that chapter is open', async () => {
    stubFetch({ bookmark: { storyId: 3, nodeId: 1, blockIndex: 0, charOffset: 9 } })
    renderReader({ path: '/stories/3/read?node=1' })

    await screen.findByRole('heading', { name: 'The Arrival' })
    await waitFor(() => {
      const mark = document.querySelector('.reader-bookmark-mark')
      expect(mark).toBeInTheDocument()
      expect(mark).toHaveStyle({ top: '120px', left: '8px', height: '24px' })
    })
    expect(lineMarkerBox).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ blockIndex: 0, charOffset: 9 }),
    )
  })

  it('hides the mark when the bookmark is in another chapter', async () => {
    stubFetch({ bookmark: { storyId: 3, nodeId: 2, blockIndex: 1, charOffset: 12 } })
    renderReader({ path: '/stories/3/read?node=1' })

    await screen.findByRole('heading', { name: 'The Arrival' })
    expect(document.querySelector('.reader-bookmark-mark')).not.toBeInTheDocument()
  })

  it('bookmarks the line at the top of the text', async () => {
    const fetchMock = stubFetch()
    renderReader()

    await screen.findByRole('heading', { name: 'The Arrival' })
    const menu = openBookmarkMenu()
    // StoryReader.css keeps the banner folded while this menu is open by matching this id.
    expect(screen.getByRole('menu').closest('.MuiModal-root')).toHaveAttribute('id', 'reader-bookmark-menu')
    expect(menu.getByRole('menuitem', { name: 'Go to bookmark' })).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(menu.getByRole('menuitem', { name: 'Bookmark this line' }))

    expect(await screen.findByText('Bookmark saved')).toBeInTheDocument()
    expect(readTopLine).toHaveBeenCalledWith(screen.getByText('old').closest('.reader-scroll'))
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/bookmark', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ nodeId: 1, blockIndex: 2, charOffset: 40 }),
    }))
    expect(openBookmarkMenu().getByRole('menuitem', { name: 'Move bookmark to this line' }))
      .toBeInTheDocument()
  })

  it('offers to go back to the bookmark when the story is opened', async () => {
    stubFetch({ bookmark: { storyId: 3, nodeId: 2, blockIndex: 1, charOffset: 12 } })
    renderReader()

    expect(await screen.findByText('You have a bookmark in “Tower”.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Go to bookmark' }))

    expect(await screen.findByRole('heading', { name: 'Tower' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/stories/3/read?node=2')
    await waitFor(() => expect(scrollToLine).toHaveBeenCalledWith(
      screen.getByText('You climb the stairs.').closest('.reader-scroll'),
      expect.objectContaining({ blockIndex: 1, charOffset: 12 }),
    ))
    await waitFor(() => expect(screen.queryByText(/you have a bookmark/i)).not.toBeInTheDocument())
  })

  it('goes to a bookmark in the open chapter without changing chapter', async () => {
    stubFetch({ bookmark: { storyId: 3, nodeId: 1, blockIndex: 0, charOffset: 9 } })
    renderReader()

    await screen.findByText('You have a bookmark in “The Arrival”.')
    fireEvent.click(openBookmarkMenu().getByRole('menuitem', { name: 'Go to bookmark' }))

    await waitFor(() => expect(scrollToLine).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ nodeId: 1, charOffset: 9 }),
    ))
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/stories\/3\/read$/)
  })

  it('does not offer the bookmark when a chapter is opened from the URL', async () => {
    stubFetch({ bookmark: { storyId: 3, nodeId: 2, blockIndex: 1, charOffset: 12 } })
    renderReader({ path: '/stories/3/read?node=3' })

    await screen.findByRole('heading', { name: 'Cellar' })
    expect(screen.queryByText(/you have a bookmark/i)).not.toBeInTheDocument()
  })

  it('removes the bookmark', async () => {
    const fetchMock = stubFetch({ bookmark: { storyId: 3, nodeId: 2, blockIndex: 1, charOffset: 12 } })
    renderReader()

    await screen.findByText('You have a bookmark in “Tower”.')
    fireEvent.click(openBookmarkMenu().getByRole('menuitem', { name: 'Remove bookmark' }))

    expect(await screen.findByText('Bookmark removed')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/bookmark', expect.objectContaining({ method: 'DELETE' }))
    expect(openBookmarkMenu().getByRole('menuitem', { name: 'Go to bookmark' }))
      .toHaveAttribute('aria-disabled', 'true')
  })

  it('still shows the story when the bookmark cannot be loaded', async () => {
    stubFetch({ failPath: '/bookmark' })
    renderReader()

    expect(await screen.findByRole('heading', { name: 'The Arrival' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('asks a logged-out visitor to log in instead of loading the story', () => {
    const fetchMock = stubFetch()
    renderReader({ user: null })

    expect(screen.getByText('Log in to read this story.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
