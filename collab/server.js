import http from 'node:http'
import { Server } from '@hocuspocus/server'
import { TiptapTransformer } from '@hocuspocus/transformer'
import { generateJSON } from '@tiptap/html/server'
import StarterKit from '@tiptap/starter-kit'
import { marked } from 'marked'
import { parseDocumentName } from './documentNames.js'

const extensions = [StarterKit.configure({ underline: false, link: false, undoRedo: false })]
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:8080'
const SECRET = process.env.COLLAB_SECRET
const EDIT_ROLES = new Set(['OWNER', 'EDITOR'])

const server = new Server({
  port: Number(process.env.PORT ?? 1234),

  // Runs on every connection. Throwing rejects it.
  async onAuthenticate({ token, documentName, connectionConfig }) {
    const doc = parseDocumentName(documentName)

    if (!doc || !token) {
      throw new Error('Unauthorized')
    }

    // Select the appropriate access endpoint for the document type.
    const path = doc.kind === 'live'
      ? `/api/stories/${doc.storyId}/collab-access`
      : `/api/stories/${doc.storyId}/nodes/${doc.nodeId}/collab-access`

    let response
    try {
      response = await fetch(`${BACKEND_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    } catch (error) {
      console.warn(`[onAuthenticate] cannot reach backend at ${BACKEND_URL}:`, error.cause ?? error)
      throw new Error('Forbidden')
    }

    if (!response.ok) {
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

    // Live documents are presence-only; there is no content to load.
    if (doc.kind === 'live') return undefined

    if (!document.isEmpty('default')) {
      return undefined // already in memory with live edits
    }

    const markdown = await loadMarkdown(doc)
    const json = generateJSON(marked.parse(markdown), extensions)
    return TiptapTransformer.toYdoc(json, 'default', extensions)
  },
})

async function loadMarkdown({ storyId, nodeId }) {
  const response = await fetch(
    `${BACKEND_URL}/internal/collab/stories/${storyId}/nodes/${nodeId}/content`,
    { headers: { 'X-Internal-Secret': SECRET } },
  )

  if (!response.ok) {
    throw new Error(`Could not load chapter (${response.status})`)
  }

  return (await response.json()).content
}

// Re-evaluates live connections when Spring says someone's access changed.
function applyAccessChange({ storyId, userId, role }) {
  for (const [name, document] of server.hocuspocus.documents) {
    if (parseDocumentName(name)?.storyId !== String(storyId)) {
      continue
    }

    for (const entry of document.getConnections()) {
      const connection = entry.connection ?? entry

      if (connection.context?.userId !== userId) {
        continue
      }

      if (role === 'NONE') {
        connection.close() // removed from the story
      } else {
        connection.readOnly = !EDIT_ROLES.has(role)
        connection.context.role = role
      }
    }
  }
}

// Internal-only HTTP port. Do not publish it outside the compose network.
http.createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/internal/access-changed'
      || !SECRET || req.headers['x-internal-secret'] !== SECRET) {
    res.writeHead(403).end()
    return
  }

  let body = ''
  req.on('data', (chunk) => { body += chunk })

  req.on('end', () => {
    try {
      applyAccessChange(JSON.parse(body))
      res.writeHead(204).end()
    } catch {
      res.writeHead(400).end()
    }
  })
}).listen(Number(process.env.INTERNAL_PORT ?? 1235))

server.listen()