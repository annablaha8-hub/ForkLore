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

/** A connection that records what it was sent and when it was closed, in order. */
const fakeConnection = (userId, log) => ({
  context: { userId, role: 'EDITOR' },
  readOnly: false,
  sendStateless: (message) => log.push(['sent', JSON.parse(message)]),
  close: () => log.push(['closed']),
})

const changeAccess = (documents, change) =>
  createInternalHandlers({ documents })['/internal/access-changed']({ storyId: 3, userId: 8, ...change })

test('access-changed tells the affected user their old and new role', () => {
  const log = []
  const documents = new Map([['story-3-live', fakeDocument([fakeConnection(8, log)])]])
  changeAccess(documents, { previousRole: 'EDITOR', role: 'VIEWER' })

  assert.deepEqual(log, [
    ['sent', { type: 'access-changed', storyId: 3, previousRole: 'EDITOR', role: 'VIEWER' }],
  ])
})

test('access-changed reaches every tab the user has open', () => {
  const log = []
  const documents = new Map([
    ['story-3-live', fakeDocument([fakeConnection(8, log), fakeConnection(8, log)])],
  ])
  changeAccess(documents, { previousRole: 'COMMENTER', role: 'EDITOR' })

  assert.equal(log.length, 2)
})

test('access-changed is sent on the live document only, not once per open chapter', () => {
  const log = []
  const documents = new Map([
    ['story-3-live', fakeDocument([fakeConnection(8, log)])],
    ['story-3-node-1', fakeDocument([fakeConnection(8, log)])],
    ['story-3-node-2', fakeDocument([fakeConnection(8, log)])],
  ])
  changeAccess(documents, { previousRole: 'EDITOR', role: 'VIEWER' })

  assert.equal(log.filter(([kind]) => kind === 'sent').length, 1)
})

test('access-changed tells nobody but the affected user of that story', () => {
  const log = []
  const documents = new Map([
    ['story-3-live', fakeDocument([fakeConnection(8, log), fakeConnection(9, log)])],
    ['story-4-live', fakeDocument([fakeConnection(8, log)])],
  ])
  changeAccess(documents, { previousRole: 'EDITOR', role: 'VIEWER' })

  assert.equal(log.length, 1)
})

test('access-changed sends nothing when the role did not actually change', () => {
  const log = []
  const documents = new Map([['story-3-live', fakeDocument([fakeConnection(8, log)])]])
  changeAccess(documents, { previousRole: 'EDITOR', role: 'EDITOR' })

  assert.deepEqual(log, [])
})

test('access-changed tells a removed user before closing their connection', () => {
  const log = []
  const documents = new Map([['story-3-live', fakeDocument([fakeConnection(8, log)])]])
  changeAccess(documents, { previousRole: 'EDITOR', role: 'NONE' })

  assert.deepEqual(log, [
    ['sent', { type: 'access-changed', storyId: 3, previousRole: 'EDITOR', role: 'NONE' }],
    ['closed'],
  ])
})

test('access-changed still updates permissions when a notification fails to send', () => {
  const connection = {
    context: { userId: 8, role: 'EDITOR' },
    readOnly: false,
    sendStateless: () => { throw new Error('socket closed') },
  }
  const documents = new Map([['story-3-live', fakeDocument([connection])]])
  const warn = console.warn
  console.warn = () => {}
  try {
    changeAccess(documents, { previousRole: 'EDITOR', role: 'VIEWER' })
  } finally {
    console.warn = warn
  }

  assert.equal(connection.readOnly, true)
  assert.equal(connection.context.role, 'VIEWER')
})

test('access-changed from an older backend without previousRole still applies but is not announced', () => {
  const log = []
  const connection = fakeConnection(8, log)
  const documents = new Map([['story-3-live', fakeDocument([connection])]])
  changeAccess(documents, { role: 'VIEWER' })

  assert.deepEqual(log, [])
  assert.equal(connection.readOnly, true)
})

test('access-changed makes a promoted user writable again', () => {
  const log = []
  const connection = { ...fakeConnection(8, log), readOnly: true }
  const documents = new Map([['story-3-live', fakeDocument([connection])]])
  changeAccess(documents, { previousRole: 'VIEWER', role: 'EDITOR' })

  assert.equal(connection.readOnly, false)
  assert.equal(connection.context.role, 'EDITOR')
})