import SubdirectoryArrowRightIcon from '@mui/icons-material/SubdirectoryArrowRight'
import { Box, Button, InputBase, Tooltip } from '@mui/material'

import StoryPresence from '../StoryGraph/StoryPresence'
import { useAuth } from '../../auth/useAuth'
import RichTextEditor from './RichTextEditor'
import { useComments } from './useComments'
import { MAX_CONTENT_BYTES, MAX_LABEL_LENGTH } from './useNodeEditor'
import './NodeEditor.css'

/**
 * Left-hand panel for writing one chapter: a title, formatted text, and a Save button.
 * The state comes from useNodeEditor so the page can also ask whether there are unsaved edits.
 * Every choice that leads into the chapter is listed above the title, each with its own editable
 * branch text. The opening chapter has none.
 *
 * @param storyId the story being edited
 * @param nodeId the chapter being edited
 * @param editor the object returned by useNodeEditor for this chapter
 * @param chapterTitles the title of each chapter in the story, keyed by id, to name where each
 *   choice comes from
 * @param readOnly whether the editor should be read-only
 * @param username the name shown on this user's cursor for the other editors
 * @param storyCollaborators people currently present in this story
 * @param canComment whether the user may leave comments on the chapter
 * @param canResolve whether the user may resolve comments
 * @param showCommentTip whether to show the one-time tip for commenters
 */
function NodeEditorPanel({
  storyId,
  nodeId,
  editor,
  chapterTitles = {},
  readOnly = false,
  username,
  storyCollaborators = [],
  canComment = false,
  canResolve = false,
  showCommentTip = false,
}) {
  const { user } = useAuth()
  const comments = useComments(storyId, nodeId)
  const {
    isLoading, loadError, title, content, branches, setTitle, setLabel,
    isDirty, isValid, bytes, isSaving, saveError, save, setContent
  } = editor

  if (isLoading) {
    return <Box className="node-editor"><p>Loading chapter...</p></Box>
  }
  if (loadError) {
    return <Box className="node-editor"><p role="alert" className="node-editor-error">{loadError}</p></Box>
  }

  const isOverLimit = bytes > MAX_CONTENT_BYTES
  let status = 'All changes saved'
  let dotClass = 'node-editor-dot node-editor-dot-saved'
  if (readOnly) {
    status = 'View only'
  } else if (isSaving) {
    status = 'Saving...'
    dotClass = 'node-editor-dot node-editor-dot-saving'
  } else if (isDirty) {
    status = 'Unsaved changes'
    dotClass = 'node-editor-dot node-editor-dot-dirty'
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    save()
  }

  // Ctrl+S or Cmd+S saves, including while the cursor is in the text.
  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      save()
    }
  }

  return (
    <Box component="form" className="node-editor" onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
      <Box className="node-editor-bar">
        <span className="node-editor-status" role="status">
          <span className={dotClass} aria-hidden="true" />
          {status}
        </span>
        <Box className="node-editor-bar-actions">
          <StoryPresence collaborators={storyCollaborators} chapterTitles={chapterTitles} />
          {!readOnly && (
            <Button
              type="submit"
              variant="contained"
              size="small"
              disableElevation
              className="node-editor-save"
              disabled={readOnly || !isDirty || !isValid || isSaving}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
          )}
        </Box>
      </Box>
      {branches.length > 0 && (
        <Box className="node-editor-branches">
          {branches.map(({ edge, label }) => {
            const from = chapterTitles[edge.fromNodeId] ?? 'another chapter'
            return (
              <Tooltip
                key={edge.id}
                title={`What the reader clicks in \u201c${from}\u201d to reach this chapter.`}
                placement="top-start"
                describeChild
              >
                {/* --label-chars lets the CSS size the text box to the label. */}
                <Box className="node-editor-branch" style={{ '--label-chars': label.length }}>
                  <SubdirectoryArrowRightIcon fontSize="small" aria-hidden="true" />
                  <span className="node-editor-branch-from">{from}</span>
                  <InputBase
                    id={`node-branch-text-${edge.id}`}
                    readOnly={readOnly}
                    placeholder="Branch text"
                    value={label}
                    onChange={(event) => setLabel(edge.id, event.target.value)}
                    slotProps={{
                      input: { 'aria-label': `Branch text from ${from}`, maxLength: MAX_LABEL_LENGTH },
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
        slotProps={{ input: { 'aria-label': 'Chapter title' } }}
      />
      <RichTextEditor
        key={nodeId}
        storyId={storyId}
        nodeId={nodeId}
        value={content}
        onChange={setContent}
        readOnly={readOnly}
        comments={comments.comments}
        canComment={canComment}
        canResolve={canResolve}
        showCommentTip={showCommentTip}
        userId={user?.id}
        onAddComment={comments.add}
        onResolveComment={comments.resolve}
        username={username}
      />
      {isOverLimit && (
        <p role="alert" className="node-editor-error">
          This chapter is too long to save. Shorten it by {(bytes - MAX_CONTENT_BYTES).toLocaleString()} bytes.
        </p>
      )}
      {saveError && <p role="alert" className="node-editor-error">{saveError}</p>}
    </Box>
  )
}

export default NodeEditorPanel
