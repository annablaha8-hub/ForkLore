import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createInternalHandlers } from './internalHandlers.js'

const fakeDocument = (connections = []) => {
  const sent = []
  return { sent, getConnections: () => connections, broadcastStateless: (m) => sent.push(m) }
}

test('story-changed is broadcast only to that story live document', () => {
  const live = fakeDocument(); const other = fakeDocument(); const node = fakeDocument()
  const documents = new Map([['story-3-live', live], ['story-4-live', other], ['story-3-node-1', node]])
  createInternalHandlers({ documents })['/internal/story-changed']({ storyId: 3, type: 'node-created' })

  assert.deepEqual(live.sent.map(JSON.parse), [{ type: 'node-created', storyId: 3 }])
  assert.equal(other.sent.length, 0)
  assert.equal(node.sent.length, 0)
})

test('story-changed for a story nobody has open does nothing', () => {
  assert.doesNotThrow(() => createInternalHandlers({ documents: new Map() })['/internal/story-changed']({ storyId: 9, type: 'edge-deleted' }))
})

test('access-changed closes the removed user on every document of the story, including live', () => {
  let closed = 0
  const connection = { context: { userId: 8 }, close: () => { closed += 1 } }
  const documents = new Map([
    ['story-3-live', fakeDocument([connection])],
    ['story-3-node-1', fakeDocument([connection])],
    ['story-4-live', fakeDocument([connection])],
  ])
  createInternalHandlers({ documents })['/internal/access-changed']({ storyId: 3, userId: 8, role: 'NONE' })
  assert.equal(closed, 2)
})

test('access-changed makes a demoted user read-only', () => {
  const connection = { context: { userId: 8, role: 'EDITOR' }, readOnly: false }
  const documents = new Map([['story-3-node-1', fakeDocument([connection])]])
  createInternalHandlers({ documents })['/internal/access-changed']({ storyId: 3, userId: 8, role: 'VIEWER' })
  assert.equal(connection.readOnly, true)
})