import { Box } from '@mui/material'
import { HocuspocusProvider } from '@hocuspocus/provider'
import { useEffect, useState } from 'react'
import { Doc } from 'yjs'

import { getAccessToken } from '../../auth/accessToken'
import RichTextEditorView from './RichTextEditorView'
import './NodeEditor.css'

/**
 * Rich-text box for a chapter, shared live with the other people editing it. Edits appear for
 * everyone within moments, without saving, and each person's cursor is shown with their name.
 * The text goes in and out as Markdown. It reads value only when it first appears, so give it a
 * new key to show different text.
 *
 * This component owns the connection to the collaboration server; the editor appears once the
 * connection exists, because the cursors need it.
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
}) {
  // The shared document. It is never destroyed on cleanup: React StrictMode mounts, cleans up and
  // mounts again in development, so a document destroyed by cleanup would be reused dead.
  const [ydoc] = useState(() => new Doc())
  const [provider, setProvider] = useState(null)
  // The connection is created here and destroyed by the cleanup, so each mount, including
  // StrictMode's second one, gets its own live connection.
  useEffect(() => {
    const created = new HocuspocusProvider({
      url: import.meta.env.VITE_COLLAB_URL ?? 'ws://localhost:1234',
      name: `story-${storyId}-node-${nodeId}`,
      document: ydoc,
      token: () => getAccessToken(),
      onAuthenticationFailed: () => {
        // TODO: display an access/authentication error
      },
    })
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProvider(created)

    return () => {
      created.destroy()
      setProvider(null)
    }
  }, [ydoc, storyId, nodeId])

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
      comments={comments}
      canComment={canComment}
      canResolve={canResolve}
      showCommentTip={showCommentTip}
      userId={userId}
      onAddComment={onAddComment}
      onResolveComment={onResolveComment}
    />
  )
}

export default RichTextEditor