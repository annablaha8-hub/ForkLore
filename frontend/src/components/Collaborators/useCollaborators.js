import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import {
  addCollaborator,
  changeCollaboratorRole,
  getCollaborators,
  removeCollaborator,
} from '../../services/api'

const NONE = []

/**
 * Loads a story's collaborators while enabled (the dialog is open) and applies changes.
 * Every change is followed by a reload, so the list always shows what the server holds.
 *
 * @returns collaborators (owner first), currentRole ("OWNER", "EDITOR", ... or null),
 *   isLoading, error, and add, changeRole, remove, each of which rejects with a message
 */
export function useCollaborators(storyId, enabled) {
  const { user } = useAuth()
  const [version, setVersion] = useState(0)
  const [loaded, setLoaded] = useState(null)
  const key = enabled && user ? `${storyId}:${user.id}:${version}` : null
  const isCurrent = key != null && loaded?.key === key
  const hasList = loaded?.storyId === storyId

  useEffect(() => {
    if (key == null) {
      return undefined
    }
    let ignore = false
    getCollaborators(storyId, user.id)
      .then((collaborators) => {
        if (!ignore) {
          setLoaded({ key, storyId, collaborators, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            key,
            storyId,
            collaborators: [],
            error: requestError instanceof Error ? requestError.message : 'Unable to load collaborators.',
          })
        }
      })
    return () => {
      ignore = true
    }
  }, [key, storyId, user])

  const reloadAfter = useCallback(async (request) => {
    await request()
    setVersion((current) => current + 1)
  }, [])

  const add = useCallback(({ username, role }) => reloadAfter(
    () => addCollaborator(storyId, { actorId: user.id, username, role }),
  ), [reloadAfter, storyId, user])

  const changeRole = useCallback((userId, role) => reloadAfter(
    () => changeCollaboratorRole(storyId, userId, { actorId: user.id, role }),
  ), [reloadAfter, storyId, user])

  const remove = useCallback((userId) => reloadAfter(
    () => removeCollaborator(storyId, userId, user.id),
  ), [reloadAfter, storyId, user])

  const collaborators = hasList ? loaded.collaborators : NONE
  const currentRole = collaborators.find((c) => c.userId === user?.id)?.role ?? null
  return {
    collaborators,
    currentRole: collaborators.find((c) => c.userId === user?.id)?.role ?? null,
    isLoading: key != null && !isCurrent && !hasList,
    error: hasList ? loaded.error : '',
    // An unknown role (still loading, or the request failed) leaves the controls on.
    // The server is what actually refuses the change.
    canEdit: currentRole == null || currentRole === 'OWNER' || currentRole === 'EDITOR',
    canComment: currentRole == null
      || currentRole === 'OWNER'
      || currentRole === 'EDITOR'
      || currentRole === 'COMMENTER',
    showCommentTip: currentRole === 'COMMENTER',
    add,
    changeRole,
    remove,
  }
}