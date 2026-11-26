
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
 * Loads one chapter and tracks the author's unsaved edits to its title and to the branch text of
 * every choice that leads into it. The chapter text is saved automatically by the collaboration
 * server.
 */
export function useNodeEditor(
  storyId,
  nodeId,
  edges = NO_EDGES,
  { onNodeSaved, onEdgeSaved, actorId } = {},
) {
  const key = nodeId == null ? null : `${storyId}:${nodeId}`

  const [loaded, setLoaded] = useState(null)
  const [draftState, setDraftState] = useState(null)
  const [saveState, setSaveState] = useState({
    key: null,
    isSaving: false,
    error: '',
  })

  // True while typed text has not yet reached the collaboration server.
  const [isContentSyncing, setContentSyncing] = useState(false)

  // Hide a previous chapter while this chapter's request is still running.
  const isCurrent = key != null && loaded?.key === key
  const node = isCurrent ? loaded.saved : null
  const loadError = isCurrent ? loaded.error : ''

  const saved = useMemo(
    () => node && { ...node, labels: labelsOf(edges) },
    [node, edges],
  )

  const draft = saved && draftState?.key === key ? draftState : saved

  useEffect(() => {
    if (key == null) {
      return undefined
    }

    let ignore = false

    getNode(storyId, nodeId)
      .then((loadedNode) => {
        if (!ignore) {
          setLoaded({
            key,
            saved: {
              title: loadedNode.title,
              content: loadedNode.content,
              persistedContent: loadedNode.content,
            },
            error: '',
          })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            key,
            saved: null,
            error: requestError instanceof Error
              ? requestError.message
              : 'Unable to load the chapter.',
          })
        }
      })

    return () => {
      ignore = true
    }
  }, [key, storyId, nodeId])

  const changedEdges = useMemo(
    () => (
      draft
        ? edges.filter((edge) => draft.labels[edge.id] !== saved.labels[edge.id])
        : []
    ),
    [draft, edges, saved],
  )

  // Only the title and branch labels are tracked as unsaved here.
  const isDirty = draft != null
    && (draft.title !== saved.title || changedEdges.length > 0)

  const bytes = draft ? contentBytes(draft.content) : 0

  // Over-long chapter text does not prevent title or branch-label saves.
  const isValid = draft != null
    && draft.title.trim() !== ''
    && edges.every((edge) => draft.labels[edge.id].length <= MAX_LABEL_LENGTH)

  const isSaving = saveState.key === key && saveState.isSaving
  const saveError = saveState.key === key ? saveState.error : ''

  const edit = useCallback((change) => {
    if (saved) {
      setDraftState((current) => {
        const base = current?.key === key ? current : saved
        return { ...base, ...change(base), key }
      })

      // A new edit gives the user another chance to save after a previous failure.
      setSaveState((current) => (
        current.key === key && current.error
          ? { ...current, error: '' }
          : current
      ))
    }
  }, [key, saved])

  const setTitle = useCallback(
    (title) => edit(() => ({ title })),
    [edit],
  )

  const setContent = useCallback(
    (content) => edit(() => ({ content })),
    [edit],
  )

  const setLabel = useCallback(
    (edgeId, label) => (
      edit((base) => ({
        labels: { ...base.labels, [edgeId]: label },
      }))
    ),
    [edit],
  )

  /** Throws away the unsaved edits and shows the saved copy again. */
  const discard = useCallback(() => {
    setDraftState(null)
    setSaveState({ key: null, isSaving: false, error: '' })
  }, [])

  /**
   * Saves the title first, then the changed branch labels.
   * Returns true if everything was saved, or false if saving failed.
   */
  const save = useCallback(async () => {
    if (!isDirty || !isValid || isSaving) {
      return false
    }

    const sent = draft
    const chapterChanged = sent.title !== saved.title

    setSaveState({ key, isSaving: true, error: '' })

    try {
      if (chapterChanged) {
        const updated = await updateNode(storyId, nodeId, {
          actorId,
          title: sent.title,
          // The server refuses text over the limit, so send the last text it holds instead.
          content: contentBytes(sent.content) > MAX_CONTENT_BYTES
            ? saved.persistedContent
            : sent.content,
        })

        setLoaded((current) => (
          current?.key === key
            ? {
                key,
                saved: {
                  title: updated.title,
                  content: sent.content,
                  persistedContent: updated.content,
                },
                error: '',
              }
            : current
        ))

        onNodeSaved?.(updated)
      }

      for (const edge of changedEdges) {
        const updated = await updateEdge(storyId, edge.id, {
          actorId,
          label: sent.labels[edge.id],
        })

        onEdgeSaved?.(updated)
      }

      // Preserve anything typed while the requests were running.
      setDraftState((current) => (
        current?.key === key && sameEdits(current, sent)
          ? null
          : current
      ))

      setSaveState((current) => (
        current.key === key
          ? { key, isSaving: false, error: '' }
          : current
      ))

      return true
    } catch (requestError) {
      const error = requestError instanceof Error
        ? requestError.message
        : 'Unable to save the chapter.'

      setSaveState((current) => (
        current.key === key
          ? { key, isSaving: false, error }
          : current
      ))

      return false
    }
  }, [
    changedEdges,
    draft,
    isDirty,
    isSaving,
    isValid,
    key,
    nodeId,
    onEdgeSaved,
    onNodeSaved,
    saved,
    storyId,
    actorId,
  ])

  // Automatically save title and branch-label changes after the user pauses typing.
  useEffect(() => {
    if (!isDirty || !isValid || isSaving || saveError) {
      return undefined
    }

    const timeout = setTimeout(() => {
      save()
    }, 700)

    return () => clearTimeout(timeout)
  }, [isDirty, isValid, isSaving, saveError, save])

  return {
    isLoading: key != null && !isCurrent,
    loadError,
    title: draft?.title ?? '',
    content: draft?.content ?? '',
    branches: draft
      ? edges.map((edge) => ({
          edge,
          label: draft.labels[edge.id],
        }))
      : [],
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
    isContentSyncing,
    setContentSyncing,
  }
}

/** Whether two drafts hold the same title, text and branch text. */
function sameEdits(a, b) {
  const ids = Object.keys(b.labels)

  return a.title === b.title
    && a.content === b.content
    && ids.length === Object.keys(a.labels).length
    && ids.every((id) => a.labels[id] === b.labels[id])
}
