import http from 'node:http'
import { Server } from '@hocuspocus/server'
import { TiptapTransformer } from '@hocuspocus/transformer'
import { generateJSON } from '@tiptap/html/server'
import StarterKit from '@tiptap/starter-kit'
import { marked } from 'marked'
import * as Y from 'yjs'

import { parseDocumentName } from './documentNames.js'
import { createInternalHandlers } from './internalHandlers.js'
import { toMarkdown } from './toMarkdown.js'

const extensions = [StarterKit.configure({ underline: false, link: false, undoRedo: false })]
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:8080'
const SECRET = process.env.COLLAB_SECRET

/** Calls the backend's internal collaboration API with the shared secret. */
function backend(path, options = {}) {
  return fetch(`${BACKEND_URL}/internal/collab${path}`, {
    ...options,
    headers: { 'X-Internal-Secret': SECRET, 'Content-Type': 'application/json', ...options.headers },
  })
}

/** The saved Markdown of a chapter, used the first time a chapter is opened in the editor. */
async function loadMarkdown({ storyId, nodeId }) {
  const response = await backend(`/stories/${storyId}/nodes/${nodeId}/content`)
  if (!response.ok) {
    throw new Error(`Could not load chapter (${response.status})`)
  }
  return (await response.json()).content
}

/** The stored Yjs state of a chapter, or null if the editor has never saved it. */
async function loadState({ storyId, nodeId }) {
  const response = await backend(`/stories/${storyId}/nodes/${nodeId}/ydoc`)
  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error(`Could not load chapter state (${response.status})`)
  }
  return Buffer.from((await response.json()).state, 'base64')
}

// A failed save is retried a few times, because the document may be unloaded right after.
async function saveSnapshot({ storyId, nodeId }, body, attempts = 4) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await backend(`/stories/${storyId}/nodes/${nodeId}/snapshot`, {
        method: 'PUT',
        body: JSON.stringify(body),
      })
      if (!response.ok) {
        throw new Error(`status ${response.status}`)
      }
      return await response.json()
    } catch (error) {
      if (attempt >= attempts) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt))
    }
  }
}

const server = new Server({
  port: Number(process.env.PORT ?? 1234),
  // Save 2 s after the last edit, and at least every 10 s while someone keeps typing. The last
  // person leaving, and a shutdown, save immediately.
  debounce: 2000,
  maxDebounce: 10000,

  // Runs on every connection. Throwing rejects it.
  async onAuthenticate({ token, documentName, connectionConfig }) {
    const doc = parseDocumentName(documentName)
    if (!doc || !token) {
      throw new Error('Unauthorized')
    }
    const path = doc.kind === 'live'
      ? `/api/stories/${doc.storyId}/collab-access`
      : `/api/stories/${doc.storyId}/nodes/${doc.nodeId}/collab-access`
    let response
    try {
      response = await fetch(`${BACKEND_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
    } catch (error) {
      console.warn(`[onAuthenticate] cannot reach backend at ${BACKEND_URL}:`, error.cause ?? error)
      throw new Error('Forbidden')
    }
    if (!response.ok) {
      // Read the backend's error response to help diagnose authentication failures.
      const body = await response.text()
      
      // non-collaborator, bad/expired token, unknown chapter
      console.warn(`[onAuthenticate] ${documentName}: backend returned ${response.status}`)
      throw new Error('Forbidden')
    }
    const { userId, role, canEdit } = await response.json()
    connectionConfig.readOnly = !canEdit // viewers can see but not write
    return { userId, storyId: doc.storyId, role } // becomes connection context
  },

  async onLoadDocument({ documentName, document }) {
    const doc = parseDocumentName(documentName)
    if (!doc) {
      throw new Error('Unknown document')
    }
    if (doc.kind === 'live') {
      return undefined // presence only; nothing to load
    }
    if (!document.isEmpty('default')) {
      return undefined // already in memory with live edits
    }

    const state = await loadState(doc)
    if (state) {
      Y.applyUpdate(document, state)
      return undefined
    }
    // First time this chapter is opened in the editor: start from its saved Markdown.
    const markdown = await loadMarkdown(doc)
    const json = generateJSON(marked.parse(markdown), extensions)
    return TiptapTransformer.toYdoc(json, 'default', extensions)
  },

  // Saves the document and its Markdown copy. The live (presence) document is never saved.
  async onStoreDocument({ documentName, document }) {
    const doc = parseDocumentName(documentName)
    if (!doc || doc.kind === 'live') {
      return
    }
    const markdown = toMarkdown(TiptapTransformer.fromYdoc(document, 'default'))
    const state = Buffer.from(Y.encodeStateAsUpdate(document)).toString('base64')
    const { contentSaved } = await saveSnapshot(doc, { state, content: markdown })
    document.broadcastStateless(
      JSON.stringify({ type: contentSaved ? 'content-saved' : 'content-too-long' }),
    )
  },
})

const handlers = createInternalHandlers(server.hocuspocus)

// Internal-only HTTP port. Do not publish it outside the compose network.
http.createServer((req, res) => {
  const handler = req.method === 'POST' ? handlers[req.url] : undefined
  if (!handler || !SECRET || req.headers['x-internal-secret'] !== SECRET) {
    res.writeHead(403).end()
    return
  }
  let body = ''
  req.on('data', (chunk) => { body += chunk })
  req.on('end', () => {
    try {
      handler(JSON.parse(body))
      res.writeHead(204).end()
    } catch {
      res.writeHead(400).end()
    }
  })
}).listen(Number(process.env.INTERNAL_PORT ?? 1235))

server.listen()

// Save every open chapter before the container stops, so the last few seconds are not lost.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, async () => {
    await server.destroy()
    process.exit(0)
  })
}