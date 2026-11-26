import { useEffect, useState } from 'react'

/**
 * Tracks who else is editing the chapter, from the provider's awareness state. Each connected
 * editor publishes { user: { name, color } }. The current user is left out, and one person with
 * several tabs open is listed once.
 *
 * @param provider the Hocuspocus provider, or null before it exists
 * @returns a list of { clientId, name, color }
 */
export function useEditingCollaborators(provider) {
  const [collaborators, setCollaborators] = useState([])

  useEffect(() => {
    const awareness = provider?.awareness
    if (!awareness) {
      return undefined
    }
    const refresh = () => {
      const byName = new Map()
      awareness.getStates().forEach((state, clientId) => {
        const name = state?.user?.name
        if (clientId === awareness.clientID || !name || byName.has(name)) {
          return
        }
        byName.set(name, { clientId, name, color: state.user.color })
      })
      setCollaborators([...byName.values()])
    }
    // Other editors arrive as awareness changes right after the connection syncs
    awareness.on('change', refresh)
    return () => awareness.off('change', refresh)
  }, [provider])

  return collaborators
}