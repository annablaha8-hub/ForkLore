import http from 'node:http'
import { Server } from '@hocuspocus/server'

const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:8080'
const SECRET = process.env.COLLAB_SECRET
const EDIT_ROLES = new Set(['OWNER', 'EDITOR'])

// Document names look like "story-3-node-12".
function parseDocumentName(name) {
  const match = /^story-(\d+)-node-(\d+)$/.exec(name)
  return match && { storyId: match[1], nodeId: match[2] }
}

const server = new Server({
  port: Number(process.env.PORT ?? 1234),

  // Runs on every connection. Throwing rejects it.
  async onAuthenticate({ token, documentName, connection }) {
    const doc = parseDocumentName(documentName)
    if (!doc || !token) {
      throw new Error('Unauthorized')
    }
    const response = await fetch(
      `${BACKEND_URL}/api/stories/${doc.storyId}/nodes/${doc.nodeId}/collab-access`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
    if (!response.ok) {
      throw new Error('Forbidden') // non-collaborator, bad/expired token, unknown chapter
    }
    const { userId, role, canEdit } = await response.json()
    connection.readOnly = !canEdit // viewers and commenters can see but not write
    return { userId, storyId: doc.storyId, role } // becomes connection context
  },
})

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