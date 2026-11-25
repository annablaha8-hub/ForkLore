import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseDocumentName } from './documentNames.js'

test('parses chapter and live document names', () => {
  assert.deepEqual(parseDocumentName('story-3-node-12'), { kind: 'node', storyId: '3', nodeId: '12' })
  assert.deepEqual(parseDocumentName('story-3-live'), { kind: 'live', storyId: '3' })
})

test('rejects anything else', () => {
  for (const name of ['story-3', 'story-x-live', 'story-3-live-extra', '']) {
    assert.equal(parseDocumentName(name), null)
  }
})