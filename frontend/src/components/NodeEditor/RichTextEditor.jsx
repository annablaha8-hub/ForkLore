import { Box } from '@mui/material'
import { HocuspocusProvider } from '@hocuspocus/provider'
import { useEffect, useRef, useState } from 'react'
import { Doc } from 'yjs'

import { getAccessToken } from '../../auth/accessToken'
import RichTextEditorView from './RichTextEditorView'
import './NodeEditor.css'

/**
 * Rich-text box for a chapter, shared live with the other people editing it. Edits appear for
 * everyone within moments, without saving, and each person's cursor is shown with their name.
 * The collaboration server saves the text automatically. The text goes in and out as Markdown.
 * It reads value only when it first appears, so give it a new key to show different text.
 *
 * This component owns the connection to the collaboration server; the editor appears once the
 * connection exists, because the cursors need it. If the server refuses the connection, an
 * error is shown in place of the editor.
 *
 * @param value the Markdown to start with
 * @param onChange called with the new Markdown after every edit
 * @param label accessible name of the text area
 * @param readOnly whether the editor should be read-only
 * @param storyId the story the chapter belongs to
 * @param nodeId the chapter being edited
 * @param comments unresolved comments on this chapter
 * @param canComment whether the user may leave comments
 * @param canResolve whether the user may resolve comments
 * @param showCommentTip whether to show the one-time tip for commenters
 * @param userId the signed-in user's id
 * @param onAddComment saves a new comment
 * @param onResolveComment resolves a comment by id
 * @param username the name shown on this user's cursor
 * @param onSyncChange called with true while edits have not reached the server yet, false after
 * @param onSaveNotice called with the type of each save message the server sends
 *   ("content-saved" or "content-too-long")
 */
function RichTextEditor({
  value = '',
  onChange,
  label = 'Chapter text',
  readOnly = false,
  storyId,
  nodeId,
  comments = [],
  canComment = false,
  canResolve = false,
  showCommentTip = false,
  userId,
  onAddComment,
  onResolveComment,
  username = 'Anonymous',
  onSyncChange,
  onSaveNotice,
}) {
  // The shared document. It is never destroyed on cleanup: React StrictMode mounts, cleans up and
  // mounts again in development, so a document destroyed by cleanup would be reused dead.
  const [ydoc] = useState(() => new Doc())
  const [provider, setProvider] = useState(null)
<<<<<<< HEAD
=======
  const [authError, setAuthError] = useState(false)
  // The connection is created once per chapter, so it reads the latest callback through a ref.
  const saveNoticeRef = useRef(onSaveNotice)

  useEffect(() => {
    saveNoticeRef.current = onSaveNotice
  }, [onSaveNotice])

>>>>>>> origin/main
  // The connection is created here and destroyed by the cleanup, so each mount, including
  // StrictMode's second one, gets its own live connection.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAuthError(false)
    const created = new HocuspocusProvider({
      url: import.meta.env.VITE_COLLAB_URL ?? 'ws://localhost:1234',
      name: `story-${storyId}-node-${nodeId}`,
      document: ydoc,
      token: () => {
        const token = getAccessToken()
        console.log('[Collab] Access token available:', Boolean(token))
        return token
      },
      onAuthenticationFailed: () => setAuthError(true),
      onStateless: ({ payload }) => {
        try {
          saveNoticeRef.current?.(JSON.parse(payload).type)
        } catch {
          // Not a message for us.
        }
      },
    })
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProvider(created)

    return () => {
      created.destroy()
      setProvider(null)
    }
  }, [ydoc, storyId, nodeId])

  if (authError) {
    return (
      <Box className="rich-text">
        <p role="alert" className="node-editor-error">
          You no longer have access to this chapter, so your changes are not being saved.
        </p>
      </Box>
    )
  }

  if (!provider) {
    return <Box className="rich-text" />
  }

  return (
    <RichTextEditorView
      ydoc={ydoc}
      provider={provider}
      value={value}
      onChange={onChange}
      label={label}
      readOnly={readOnly}
      username={username}
<<<<<<< HEAD
      comments={comments}
      canComment={canComment}
      canResolve={canResolve}
      showCommentTip={showCommentTip}
      userId={userId}
      onAddComment={onAddComment}
      onResolveComment={onResolveComment}
=======
      onSyncChange={onSyncChange}
>>>>>>> origin/main
    />
  )
}

export default RichTextEditor