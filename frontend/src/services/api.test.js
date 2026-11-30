import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  changePassword,
  changeUsername,
  createNode,
  createEdge,
  createStory,
  createComment,
  createUser,
  deleteBookmark,
  deleteStory,
  deleteNode,
  getComments,
  getBookmark,
  getGraph,
  getPublicStories,
  getTags,
  setStoryTags,
  getStories,
  login,
  resolveComment,
  saveBookmark,
  updateNode,
  updateStory,
} from './api'
import { getAccessToken, setAccessToken } from '../auth/accessToken'

// This is the test for the login api service. It verifies that the login function correctly posts 
// credentials to the server and handles responses appropriately. 
describe('login API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // Test case for successful login
  it('posts credentials to the Spring Boot login endpoint', async () => {
    const responseBody = { id: 7, username: 'alice' }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => responseBody,
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(login({ username: 'alice', password: 'secret123' })).resolves
      .toEqual(responseBody)

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice', password: 'secret123' }),
    })
  })

  // Test case for invalid credentials
  it('reports invalid credentials when the server responds with 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401 }),
    )

    await expect(login({ username: 'alice', password: 'incorrect' })).rejects
      .toThrow('Invalid username or password.')
  })
})

// Tests for the stories api service
describe('stories API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('gets the stories of a user', async () => {
    const responseBody = [{ id: 1, title: 'Tale', role: 'owner' }]
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(getStories(7)).resolves.toEqual(responseBody)

    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories', {
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('posts a new story for the user', async () => {
    const responseBody = { id: 3, title: 'Tale', role: 'owner' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      createStory(7, { title: 'Tale', description: 'd', visibility: 'PUBLIC' }),
    ).resolves.toEqual(responseBody)

    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Tale', description: 'd', visibility: 'PUBLIC' }),
    })
  })

  it('reports a title problem when the server responds with 400', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }))

    await expect(createStory(7, { title: '' })).rejects.toThrow(/title/i)
  })

  it('falls back to a generic message for other errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }))

    await expect(getStories(7)).rejects.toThrow('Request failed with status 500.')
  })
})

// Tests for the create user api service
describe('create user API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts a new user', async () => {
    const responseBody = { id: 1, username: 'alice', email: 'a@x.com' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(createUser({ username: 'alice', email: 'a@x.com', password: 'pw' }))
      .resolves.toEqual(responseBody)
    expect(fetchMock).toHaveBeenCalledWith('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice', email: 'a@x.com', password: 'pw' }),
    })
  })

  it('reports a taken username or email on 409', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 409 }))

    await expect(createUser({ username: 'a', email: 'b', password: 'c' }))
      .rejects.toThrow(/already taken/i)
  })
})

// Tests for the change username api service
describe('change username API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('puts the new username and returns the updated user', async () => {
    const responseBody = { id: 7, username: 'alicia', email: 'a@x.com' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(changeUsername(7, { username: 'alicia' })).resolves.toEqual(responseBody)

    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/username', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alicia' }),
    })
  })

  it('reports a taken username when the server responds with 409', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 409 }))

    await expect(changeUsername(7, { username: 'bob' })).rejects.toThrow('That username is already taken.')
  })

  it('reports a username problem when the server responds with 400', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }))

    await expect(changeUsername(7, { username: '' })).rejects.toThrow(/username/i)
  })

  it('reports a missing user when the server responds with 404', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))

    await expect(changeUsername(7, { username: 'alicia' })).rejects.toThrow('User not found.')
  })

  it('reports when the authenticated user does not match the route', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))

    await expect(changeUsername(7, { username: 'alicia' }))
      .rejects.toThrow(/cannot change another user's username/i)
  })
})

// Tests for the change password api service
describe('change password API service', () => {
  afterEach(() => {
    setAccessToken(null)
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('puts the current and new passwords', async () => {
    // A successful change returns 204 with no body, so the mock has no json method
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 })
    vi.stubGlobal('fetch', fetchMock)

    await changePassword(7, { currentPassword: 'old-pw', newPassword: 'new-pw' })

    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'old-pw', newPassword: 'new-pw' }),
    })
  })

  it('reports a wrong current password when the server responds with 401', async () => {
    setAccessToken('valid-token')
    localStorage.setItem('forklore-auth-session', JSON.stringify({
      id: 7,
      username: 'alice',
      accessToken: 'valid-token',
    }))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))

    await expect(changePassword(7, { currentPassword: 'wrong', newPassword: 'new-pw' }))
      .rejects.toThrow(/current password is incorrect/i)
    expect(getAccessToken()).toBe('valid-token')
    expect(localStorage.getItem('forklore-auth-session')).not.toBeNull()
  })

  it('reports a password problem when the server responds with 400', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }))

    await expect(changePassword(7, { currentPassword: 'old-pw', newPassword: 'old-pw' }))
      .rejects.toThrow(/password/i)
  })

  it('falls back to a generic message for other errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }))

    await expect(changePassword(7, { currentPassword: 'old-pw', newPassword: 'new-pw' }))
      .rejects.toThrow()
  })
})

// Tests for loading, creating, editing, and deleting chapters
describe('story graph API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('gets the graph of a story', async () => {
    const responseBody = {
      nodes: [{ id: 1, title: 'Arrival' }, { id: 2, title: 'Tower' }],
      edges: [{ id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 }],
    }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(getGraph(3)).resolves.toEqual(responseBody)

    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/graph', {
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('reports a missing story when loading the graph', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))

    await expect(getGraph(3)).rejects.toThrow('Story not found.')
  })

  it('reports when the user cannot access a story', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))

    await expect(getGraph(3)).rejects.toThrow(/do not have permission to access this story/i)
  })

  it('posts the opening chapter without a parent', async () => {
    const responseBody = { node: { id: 1, title: 'Arrival', content: '' }, edge: null }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(createNode(3, { title: 'Arrival' })).resolves.toEqual(responseBody)

    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Arrival', content: '' }),
    })
  })

  it('posts a branch with the chapter it leaves and the choice text', async () => {
    const responseBody = {
      node: { id: 2, title: 'Tower', content: '' },
      edge: { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 },
    }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(createNode(3, {
      title: 'Tower',
      content: 'Hidden climb.',
      fromNodeId: 1,
      label: 'Climb',
    })).resolves.toEqual(responseBody)

    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Tower',
        content: 'Hidden climb.',
        fromNodeId: 1,
        label: 'Climb',
      }),
    })
  })

  it('reports a chapter problem when the server responds with 400', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }))

    await expect(createNode(3, { title: '' })).rejects.toThrow(/chapter title/i)
  })

  it('updates a chapter', async () => {
    const updated = { id: 2, title: 'The Tower', content: 'A new climb.' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updated })
    vi.stubGlobal('fetch', fetchMock)

    await expect(updateNode(3, 2, { actorId: 7, title: updated.title, content: updated.content }))
      .resolves.toEqual(updated)
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/2', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: 7, title: updated.title, content: updated.content }),
    })
  })

  it('deletes a chapter with a 204 response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 })
    vi.stubGlobal('fetch', fetchMock)

    await expect(deleteNode(3, 2)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/2', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('creates a choice between existing chapters', async () => {
    const edge = { id: 12, fromNodeId: 1, toNodeId: 3, label: 'Return', displayOrder: 1 }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => edge })
    vi.stubGlobal('fetch', fetchMock)

    await expect(createEdge(3, { actorId: 7, fromNodeId: 1, toNodeId: 3, label: 'Return' }))
      .resolves.toEqual(edge)
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/edges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: 7, fromNodeId: 1, toNodeId: 3, label: 'Return' }),
    })
  })
})

// Tests for updating story meta data
describe('update story API service', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('puts the new fields and returns the updated story', async () => {
    const responseBody = { id: 3, title: 'New', status: 'PUBLISHED' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(updateStory(7, 3, { title: 'New', description: 'd', status: 'PUBLISHED' }))
      .resolves.toEqual(responseBody)
    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories/3', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'New', description: 'd', status: 'PUBLISHED' }),
    })

  })

  it('reports a permission problem on 403', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))
    await expect(updateStory(7, 3, { title: 'x', status: 'DRAFT' })).rejects.toThrow(/permission/i)
  })

  it('sends the visibility when one is given', async () => {
    const responseBody = { id: 3, title: 'New', visibility: 'PUBLIC' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => responseBody })
    vi.stubGlobal('fetch', fetchMock)

    await expect(updateStory(7, 3, {
      title: 'New', description: 'd', status: 'PUBLISHED', visibility: 'PUBLIC',
    })).resolves.toEqual(responseBody)
    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories/3', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'New', description: 'd', status: 'PUBLISHED', visibility: 'PUBLIC',
      }),
    })
  })
})

// Tests for the chapter comments api service
describe('comments API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the unresolved comments for a chapter', async () => {
    const comments = [{ id: 1, body: 'Tighten this.', resolved: false }]
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => comments,
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(getComments(3, 9)).resolves.toEqual(comments)
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/9/comments', {
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('posts a comment with an optional range', async () => {
    const saved = { id: 2, body: 'Nice line.', fromOffset: 1, toOffset: 5 }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => saved,
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(createComment(3, 9, {
      body: 'Nice line.',
      fromOffset: 1,
      toOffset: 5,
      quotedText: 'Nice',
    })).resolves.toEqual(saved)
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/9/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        body: 'Nice line.',
        fromOffset: 1,
        toOffset: 5,
        quotedText: 'Nice',
      }),
    })
  })

  it('resolves a comment', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 2, resolved: true }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(resolveComment(3, 9, 2)).resolves.toEqual({ id: 2, resolved: true })
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/9/comments/2/resolve', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('explains create and resolve errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))

    await expect(createComment(3, 9, { body: 'Hi' }))
      .rejects.toThrow('You do not have permission to comment on this story.')
    await expect(resolveComment(3, 9, 2))
      .rejects.toThrow('You do not have permission to resolve comments on this story.')
  })
})

// Tests for the delete story api service
describe('delete story API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends a delete for the story', async () => {
    // A successful delete returns 204 with no body, so the mock has no json method
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 })
    vi.stubGlobal('fetch', fetchMock)

    await expect(deleteStory(7, 3)).resolves.toBeUndefined()

    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories/3', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('reports that only the owner can delete on 403', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))

    await expect(deleteStory(7, 3)).rejects.toThrow('Only the owner can delete this story.')
  })

  it('reports a missing story on 404', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))

    await expect(deleteStory(7, 3)).rejects.toThrow('Story not found.')
  })
})

// Tests for the bookmark api service
describe('bookmark API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the bookmark for a story', async () => {
    const bookmark = { storyId: 3, nodeId: 2, blockIndex: 1, charOffset: 12 }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => bookmark,
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(getBookmark(3)).resolves.toEqual(bookmark)
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/bookmark', {
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('returns null when the story has no bookmark', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 204 }))

    await expect(getBookmark(3)).resolves.toBeNull()
  })

  it('saves the bookmark on a line', async () => {
    const bookmark = { storyId: 3, nodeId: 2, blockIndex: 1, charOffset: 12 }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => bookmark,
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(saveBookmark(3, { nodeId: 2, blockIndex: 1, charOffset: 12 }))
      .resolves.toEqual(bookmark)
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/bookmark', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nodeId: 2, blockIndex: 1, charOffset: 12 }),
    })
  })

  it('removes the bookmark', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 })
    vi.stubGlobal('fetch', fetchMock)

    await expect(deleteBookmark(3)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/bookmark', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('explains a chapter that can no longer be bookmarked', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }))

    await expect(saveBookmark(3, { nodeId: 2, blockIndex: 0, charOffset: 0 }))
      .rejects.toThrow('This chapter can no longer be bookmarked.')
  })

  it('explains a permission error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))

    await expect(getBookmark(3)).rejects.toThrow('You do not have permission to read this story.')
    await expect(saveBookmark(3, { nodeId: 2, blockIndex: 0, charOffset: 0 }))
      .rejects.toThrow('You do not have permission to read this story.')
    await expect(deleteBookmark(3)).rejects.toThrow('You do not have permission to read this story.')
  })

  it('reports a missing story', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))

    await expect(getBookmark(3)).rejects.toThrow('Story not found.')
    await expect(saveBookmark(3, { nodeId: 2, blockIndex: 0, charOffset: 0 }))
      .rejects.toThrow('Story not found.')
    await expect(deleteBookmark(3)).rejects.toThrow('Story not found.')
  })
})

describe('authenticated API requests', () => {
  afterEach(() => {
    setAccessToken(null)
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('attaches the in-memory access token to protected API requests', async () => {
    setAccessToken('test-token')
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [] })
    vi.stubGlobal('fetch', fetchMock)

    await getStories(7)

    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories', {
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test-token',
      },
    })
    expect(getAccessToken()).toBe('test-token')
  })

  it('clears the session when a protected API request responds with 401', async () => {
    setAccessToken('expired-token')
    localStorage.setItem('forklore-auth-session', JSON.stringify({
      id: 7,
      username: 'alice',
      accessToken: 'expired-token',
    }))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))

    await expect(getStories(7)).rejects.toThrow('Request failed with status 401.')

    expect(getAccessToken()).toBeNull()
    expect(localStorage.getItem('forklore-auth-session')).toBeNull()
  })
})

// Tests for the public story browse and search request
describe('getPublicStories', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks for the first page by default', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [] }) })
    vi.stubGlobal('fetch', fetchMock)

    await getPublicStories()

    expect(fetchMock.mock.calls[0][0]).toBe('/api/stories?page=0&size=20')
  })

  it('sends the page, search text and each tag', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [] }) })
    vi.stubGlobal('fetch', fetchMock)

    await getPublicStories({ page: 2, size: 5, query: ' dragon ', tags: ['fantasy', 'sci-fi'] })

    expect(fetchMock.mock.calls[0][0])
      .toBe('/api/stories?page=2&size=5&q=dragon&tags=fantasy&tags=sci-fi')
  })
})

// Test for loading the tag list
describe('getTags', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the tags from the tags endpoint', async () => {
    const tags = [{ id: 1, name: 'fantasy' }]
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => tags })
    vi.stubGlobal('fetch', fetchMock)

    await expect(getTags()).resolves.toEqual(tags)

    expect(fetchMock.mock.calls[0][0]).toBe('/api/tags')
  })
})

// Test for saving a story's tags
describe('setStoryTags', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('puts the tag names on the story', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 3 }) })
    vi.stubGlobal('fetch', fetchMock)

    await setStoryTags(7, 3, ['fantasy', 'horror'])

    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories/3/tags', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tags: ['fantasy', 'horror'] }),
    })
  })

  it('explains a permission error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))

    await expect(setStoryTags(7, 3, [])).rejects.toThrow(/permission/i)
  })
})
