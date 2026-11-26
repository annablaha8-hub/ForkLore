
import SubdirectoryArrowRightIcon from '@mui/icons-material/SubdirectoryArrowRight'
import { Box, InputBase, Tooltip } from '@mui/material'
import { useEffect, useState } from 'react'
import StoryPresence from '../StoryGraph/StoryPresence'
import RichTextEditor from './RichTextEditor'
import { MAX_CONTENT_BYTES, MAX_LABEL_LENGTH } from './useNodeEditor'
import './NodeEditor.css'

/**
 * Left-hand panel for writing one chapter.
 * The title and branch text are automatically saved by useNodeEditor.
 * Chapter text is synchronized through the collaboration server.
 */
function NodeEditorPanel({
  storyId,
  nodeId,
  editor,
  chapterTitles = {},
  readOnly = false,
  username,
  storyCollaborators = [],
}) {
  const {
    isLoading,
    loadError,
    title,
    content,
    branches,
    setTitle,
    setLabel,
    isDirty,
    isValid,
    bytes,
    isSaving,
    saveError,
    save,
    setContent,
    isContentSyncing,
    setContentSyncing,
  } = editor

  // The chapter for which the server said the Markdown copy is too long to store.
  const [tooLongNodeId, setTooLongNodeId] = useState(null)

  // Start by showing that the initially loaded chapter is saved.
  const [showSavedStatus, setShowSavedStatus] = useState(true)

  const hasPendingChanges = isDirty || isSaving || isContentSyncing

  // Reset the status when switching to a different chapter.
  useEffect(() => {
    setShowSavedStatus(true)
  }, [storyId, nodeId])

  // Keep "Saving..." visible until 1.5 seconds after all saving and syncing finish.
  useEffect(() => {
    if (readOnly || hasPendingChanges) {
      setShowSavedStatus(false)
      return undefined
    }

    const timeout = setTimeout(() => {
      setShowSavedStatus(true)
    }, 500)

    return () => clearTimeout(timeout)
  }, [readOnly, hasPendingChanges])

  if (isLoading) {
    return (
      <Box className="node-editor">
        <p>Loading chapter...</p>
      </Box>
    )
  }

  if (loadError) {
    return (
      <Box className="node-editor">
        <p role="alert" className="node-editor-error">
          {loadError}
        </p>
      </Box>
    )
  }

  const handleSaveNotice = (type) => {
    if (type === 'content-too-long') {
      setTooLongNodeId(nodeId)
    } else if (type === 'content-saved') {
      setTooLongNodeId(null)
    }
  }

  const isOverLimit = bytes > MAX_CONTENT_BYTES
  const isTooLongOnServer = tooLongNodeId === nodeId

  let status = 'All changes saved'
  let dotClass = 'node-editor-dot node-editor-dot-saved'

  if (readOnly) {
    status = 'View only'
  } else if (saveError || (isDirty && !isValid)) {
    status = 'Unsaved changes'
    dotClass = 'node-editor-dot node-editor-dot-dirty'
  } else if (hasPendingChanges || !showSavedStatus) {
    status = 'Saving...'
    dotClass = 'node-editor-dot node-editor-dot-saving'
  }

  // Ctrl+S or Cmd+S forces an immediate save.
  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      save()
    }
  }

  return (
    <Box className="node-editor" onKeyDown={handleKeyDown}>
      <Box className="node-editor-bar">
        <span className="node-editor-status" role="status">
          <span className={dotClass} aria-hidden="true" />
          {status}
        </span>

        <Box className="node-editor-bar-actions">
          <StoryPresence
            collaborators={storyCollaborators}
            chapterTitles={chapterTitles}
          />
        </Box>
      </Box>

      {branches.length > 0 && (
        <Box className="node-editor-branches">
          {branches.map(({ edge, label }) => {
            const from = chapterTitles[edge.fromNodeId] ?? 'another chapter'

            return (
              <Tooltip
                key={edge.id}
                title={`What the reader clicks in “${from}” to reach this chapter.`}
                placement="top-start"
                describeChild
              >
                <Box
                  className="node-editor-branch"
                  style={{ '--label-chars': label.length }}
                >
                  <SubdirectoryArrowRightIcon
                    fontSize="small"
                    aria-hidden="true"
                  />

                  <span className="node-editor-branch-from">
                    {from}
                  </span>

                  <InputBase
                    id={`node-branch-text-${edge.id}`}
                    readOnly={readOnly}
                    placeholder="Branch text"
                    value={label}
                    onChange={(event) => setLabel(edge.id, event.target.value)}
                    slotProps={{
                      input: {
                        'aria-label': `Branch text from ${from}`,
                        maxLength: MAX_LABEL_LENGTH,
                      },
                    }}
                  />
                </Box>
              </Tooltip>
            )
          })}
        </Box>
      )}

      <InputBase
        required
        fullWidth
        readOnly={readOnly}
        id="node-title"
        className="node-editor-title"
        placeholder="Chapter title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        slotProps={{
          input: { 'aria-label': 'Chapter title' },
        }}
      />

      <RichTextEditor
        key={nodeId}
        storyId={storyId}
        nodeId={nodeId}
        value={content}
        onChange={setContent}
        readOnly={readOnly}
        username={username}
        onSyncChange={setContentSyncing}
        onSaveNotice={handleSaveNotice}
      />

      {(isOverLimit || isTooLongOnServer) && (
        <p role="alert" className="node-editor-error">
          This chapter is too long for the rest of the app to show. Your text is still saved while
          you type; shorten it
          {isOverLimit
            ? ` by ${(bytes - MAX_CONTENT_BYTES).toLocaleString()} bytes`
            : ''}{' '}
          so the saved copy can be updated.
        </p>
      )}

      {saveError && (
        <p role="alert" className="node-editor-error">
          {saveError}
        </p>
      )}
    </Box>
  )
}

export default NodeEditorPanel
