import { useCallback, useEffect, useMemo, useState } from 'react'

import { getNode, updateEdge, updateNode } from '../../services/api'

/** Largest chapter text the server accepts, in UTF-8 bytes. */
export const MAX_CONTENT_BYTES = 65535

/** Longest branch text the server accepts, in characters. */
export const MAX_LABEL_LENGTH = 250

const encoder = new TextEncoder()
const NO_EDGES = []

/** Size of the text as the server counts it: UTF-8 bytes, not characters. */
export function contentBytes(text) {
  return encoder.encode(text).length
}

/** The saved branch text of each choice, keyed by the choice's id. */
function labelsOf(edges) {
  return Object.fromEntries(edges.map((edge) => [edge.id, edge.label ?? '']))
}

/**
 * Loads one chapter and tracks the author's unsaved edits to it and to the branch text of every
 * choice that leads into it.
 *
 * @param storyId id from the route
 * @param nodeId the chapter to edit, or null when there is none
 * @param edges the choices that lead into the chapter, none for the opening chapter. Their labels
 *   are the saved branch text, so the caller keeps them up to date through onEdgeSaved, and passes
 *   the same array between renders unless a choice changed.
 * @param callbacks onNodeSaved and onEdgeSaved, each called with the server's copy after a save.
 *   They must keep the same identity between renders.
 * @returns the chapter's title and text (Markdown), setters for both, branches (one entry per
 *   incoming choice, with its current text) and setLabel(edgeId, text), whether anything differs
 *   from the saved copy (isDirty), whether it can be saved (isValid), and save and discard
 */
export function useNodeEditor(storyId, nodeId, edges = NO_EDGES, { onNodeSaved, onEdgeSaved, actorId } = {}) {
  const key = nodeId == null ? null : `${storyId}:${nodeId}`
  const [loaded, setLoaded] = useState(null) // Null until the request for this chapter finishes.
  const [draftState, setDraftState] = useState(null) // The edits made to the chapter with this key.
  const [saveState, setSaveState] = useState({ key: null, isSaving: false, error: '' })

  // Hide a previous chapter while this chapter's request is still running.
  const isCurrent = key != null && loaded?.key === key
  const node = isCurrent ? loaded.saved : null
  const loadError = isCurrent ? loaded.error : ''
  const saved = useMemo(() => node && { ...node, labels: labelsOf(edges) }, [node, edges])
  const draft = saved && draftState?.key === key ? draftState : saved

  useEffect(() => {
    if (key == null) {
      return undefined
    }
    let ignore = false // Drop the response if another chapter was opened before it arrived.
    getNode(storyId, nodeId)
      .then((loadedNode) => {
        if (!ignore) {
          setLoaded({ key, saved: { title: loadedNode.title, content: loadedNode.content }, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            key,
            saved: null,
            error: requestError instanceof Error ? requestError.message : 'Unable to load the chapter.',
          })
        }
      })
    return () => {
      ignore = true
    }
  }, [key, storyId, nodeId])

  const changedEdges = useMemo(
    () => (draft ? edges.filter((edge) => draft.labels[edge.id] !== saved.labels[edge.id]) : []),
    [draft, edges, saved],
  )
  const isDirty = draft != null && (
    draft.title !== saved.title
    || draft.content !== saved.content
    || changedEdges.length > 0
  )
  const bytes = draft ? contentBytes(draft.content) : 0
  const isValid = draft != null
    && draft.title.trim() !== ''
    && bytes <= MAX_CONTENT_BYTES
    && edges.every((edge) => draft.labels[edge.id].length <= MAX_LABEL_LENGTH)
  const isSaving = saveState.key === key && saveState.isSaving
  const saveError = saveState.key === key ? saveState.error : ''

  const edit = useCallback((change) => {
    if (saved) {
      setDraftState((current) => {
        const base = current?.key === key ? current : saved
        return { ...base, ...change(base), key }
      })
    }
  }, [key, saved])
  const setTitle = useCallback((title) => edit(() => ({ title })), [edit])
  const setContent = useCallback((content) => edit(() => ({ content })), [edit])
  const setLabel = useCallback((edgeId, label) => (
    edit((base) => ({ labels: { ...base.labels, [edgeId]: label } }))
  ), [edit])

  /** Throws away the unsaved edits and shows the saved copy again. */
  const discard = useCallback(() => {
    setDraftState(null)
    setSaveState({ key: null, isSaving: false, error: '' })
  }, [])

  /**
   * Saves the edits: the chapter first, then the branch text of each choice that changed, one
   * after another. Resolves to true when everything was saved, or false when something was not.
   * It stops at the first failure; what was already saved counts as saved, and the rest stays
   * unsaved so another try picks up where this one stopped.
   */
  const save = useCallback(async () => {
    if (!isDirty || !isValid || isSaving) {
      return false
    }
    const sent = draft
    const chapterChanged = sent.title !== saved.title || sent.content !== saved.content
    setSaveState({ key, isSaving: true, error: '' })
    try {
      if (chapterChanged) {
        const updated = await updateNode(storyId, nodeId, {
          actorId,
          title: sent.title,
          content: sent.content,
        })
        setLoaded((current) => (current?.key === key
          ? { key, saved: { title: updated.title, content: updated.content }, error: '' }
          : current))
        onNodeSaved?.(updated)
      }
      for (const edge of changedEdges) {
        const updated = await updateEdge(storyId, edge.id, {
          actorId,
          label: sent.labels[edge.id],
        })
        onEdgeSaved?.(updated)
      }
      // Keep anything typed while the requests ran; clear the draft only if it was what we sent.
      setDraftState((current) => (current?.key === key && sameEdits(current, sent) ? null : current))
      setSaveState((current) => (current.key === key ? { key, isSaving: false, error: '' } : current))
      return true
    } catch (requestError) {
      const error = requestError instanceof Error ? requestError.message : 'Unable to save the chapter.'
      setSaveState((current) => (current.key === key ? { key, isSaving: false, error } : current))
      return false
    }
  }, [changedEdges, draft, isDirty, isSaving, isValid, key, nodeId, onEdgeSaved, onNodeSaved, saved, storyId, actorId])

  return {
    isLoading: key != null && !isCurrent,
    loadError,
    title: draft?.title ?? '',
    content: draft?.content ?? '',
    branches: draft ? edges.map((edge) => ({ edge, label: draft.labels[edge.id] })) : [],
    setTitle,
    setContent,
    setLabel,
    isDirty,
    isValid,
    bytes,
    isSaving,
    saveError,
    save,
    discard,
  }
}

/** Whether two drafts hold the same title, text and branch text. */
function sameEdits(a, b) {
  const ids = Object.keys(b.labels)
  return a.title === b.title && a.content === b.content
    && ids.length === Object.keys(a.labels).length
    && ids.every((id) => a.labels[id] === b.labels[id])
}
