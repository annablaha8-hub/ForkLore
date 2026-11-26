import { parseDocumentName } from './documentNames.js'

const EDIT_ROLES = new Set(['OWNER', 'EDITOR'])

/** Handlers for the notifications Spring sends. `hocuspocus` is server.hocuspocus. */
export function createInternalHandlers(hocuspocus) {
  return {
    // Re-evaluates live connections when someone's access changed, and tells that person.
    '/internal/access-changed': ({ storyId, userId, role, previousRole }) => {
      for (const [name, document] of hocuspocus.documents) {
        const parsed = parseDocumentName(name)
        if (parsed?.storyId !== String(storyId)) continue
        // Only the live document is told, so a user with several chapters open is not told twice.
        // Notifications from an older backend have no previousRole, and are not announced.
        const announce = parsed.kind === 'live' && previousRole != null && previousRole !== role
        for (const entry of document.getConnections()) {
          const connection = entry.connection ?? entry
          if (connection.context?.userId !== userId) continue
          // Sent before closing a removed user's connection, which would drop it otherwise.
          if (announce) {
            try {
              connection.sendStateless(
                JSON.stringify({ type: 'access-changed', storyId, previousRole, role }),
              )
            } catch (error) {
              console.warn(`[access-changed] could not tell user ${userId}:`, error)
            }
          }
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