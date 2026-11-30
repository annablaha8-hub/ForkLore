import { parseDocumentName } from './documentNames.js'

const EDIT_ROLES = new Set(['OWNER', 'EDITOR'])

/** Handlers for the notifications Spring sends. `hocuspocus` is server.hocuspocus. */
export function createInternalHandlers(hocuspocus) {
  return {
    // Re-evaluates live connections when someone's access changed.
    '/internal/access-changed': ({ storyId, userId, role }) => {
      for (const [name, document] of hocuspocus.documents) {
        if (parseDocumentName(name)?.storyId !== String(storyId)) continue
        for (const entry of document.getConnections()) {
          const connection = entry.connection ?? entry
          if (connection.context?.userId !== userId) continue
          if (role === 'NONE') {
            connection.close()
          } else {
            connection.readOnly = !EDIT_ROLES.has(role)
            connection.context.role = role
          }
        }
      }
    },
    // Tells everyone connected to the story that its graph changed.
    '/internal/story-changed': ({ storyId, type }) => {
      hocuspocus.documents.get(`story-${storyId}-live`)
        ?.broadcastStateless(JSON.stringify({ type, storyId }))
    },
  }
}