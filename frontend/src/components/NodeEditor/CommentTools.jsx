import CheckIcon from '@mui/icons-material/Check'
import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Badge,
  Box,
  Button,
  IconButton,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  Snackbar,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { useEffect, useState } from 'react'

const TIP_STORAGE_PREFIX = 'forklore.comment-tip.seen.'
const MAX_BODY_LENGTH = 2000

/**
 * Context menu, compose/view popovers, chapter-level comment list and the first-time tip for
 * commenters. Highlights themselves live in the editor; this only handles the chrome around them.
 *
 * @param editor the TipTap editor, or null while it is still starting
 * @param editorRootRef ref to the element that wraps the editor DOM
 * @param comments unresolved comments on this chapter
 * @param canComment whether the user may leave comments
 * @param canResolve whether the user may resolve comments
 * @param showTip whether to show the one-time commenter tip
 * @param userId the signed-in user's id, used to remember the tip was seen
 * @param onAdd saves a new comment
 * @param onResolve resolves a comment by id
 */
function CommentTools({
  editor,
  editorRootRef,
  comments,
  canComment,
  canResolve,
  showTip,
  userId,
  onAdd,
  onResolve,
}) {
  const [menu, setMenu] = useState(null)
  const [compose, setCompose] = useState(null)
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState(null)
  const [chapterMenu, setChapterMenu] = useState(null)
  const [tipDismissed, setTipDismissed] = useState(false)

  const chapterComments = comments.filter(
    (comment) => comment.fromOffset == null || comment.toOffset == null,
  )
  const tipSeen = userId != null
    && typeof window !== 'undefined'
    && Boolean(window.localStorage.getItem(`${TIP_STORAGE_PREFIX}${userId}`))
  const tipOpen = showTip && userId != null && !tipDismissed && !tipSeen

  useEffect(() => {
    const root = editorRootRef.current
    if (!root) {
      return undefined
    }

    const onContextMenu = (event) => {
      if (!canComment || !editor) {
        return
      }
      event.preventDefault()
      const { from, to, empty } = editor.state.selection
      const quotedText = empty ? null : editor.state.doc.textBetween(from, to, ' ')
      setMenu({
        mouseX: event.clientX,
        mouseY: event.clientY,
        fromOffset: empty ? null : from,
        toOffset: empty ? null : to,
        quotedText: quotedText?.trim() ? quotedText : null,
      })
    }

    const onClick = (event) => {
      const target = event.target.closest?.('[data-comment-id]')
      if (!target) {
        return
      }
      const commentId = Number(target.getAttribute('data-comment-id'))
      const comment = comments.find((entry) => entry.id === commentId)
      if (!comment) {
        return
      }
      setView({
        comment,
        anchor: { left: event.clientX, top: event.clientY },
      })
    }

    root.addEventListener('contextmenu', onContextMenu)
    root.addEventListener('click', onClick)
    return () => {
      root.removeEventListener('contextmenu', onContextMenu)
      root.removeEventListener('click', onClick)
    }
  }, [editorRootRef, canComment, comments, editor])

  const dismissTip = () => {
    if (userId != null) {
      window.localStorage.setItem(`${TIP_STORAGE_PREFIX}${userId}`, '1')
    }
    setTipDismissed(true)
  }

  const openComposeFromMenu = () => {
    setCompose({
      anchor: { left: menu.mouseX, top: menu.mouseY },
      fromOffset: menu.fromOffset,
      toOffset: menu.toOffset,
      quotedText: menu.quotedText,
    })
    setBody('')
    setError('')
    setMenu(null)
  }

  const submitComment = async () => {
    const text = body.trim()
    if (!text) {
      setError('Enter a comment.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onAdd({
        body: text,
        fromOffset: compose.fromOffset,
        toOffset: compose.toOffset,
        quotedText: compose.quotedText,
      })
      setCompose(null)
      setBody('')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save the comment.')
    } finally {
      setSaving(false)
    }
  }

  const resolveViewed = async () => {
    if (!view) {
      return
    }
    try {
      await onResolve(view.comment.id)
      setView(null)
    } catch (resolveError) {
      setError(resolveError instanceof Error ? resolveError.message : 'Unable to resolve the comment.')
    }
  }

  return (
    <>
      {chapterComments.length > 0 && (
        <Tooltip title="Chapter comments">
          <IconButton
            size="small"
            aria-label="Chapter comments"
            onClick={(event) => setChapterMenu(event.currentTarget)}
            className="comment-chapter-button"
          >
            <Badge badgeContent={chapterComments.length} color="primary">
              <ChatBubbleOutlineOutlinedIcon fontSize="small" />
            </Badge>
          </IconButton>
        </Tooltip>
      )}

      <Menu
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={menu ? { top: menu.mouseY, left: menu.mouseX } : undefined}
      >
        <MenuItem onClick={openComposeFromMenu}>
          {menu?.quotedText ? 'Comment on selection' : 'Comment on chapter'}
        </MenuItem>
      </Menu>

      <Popover
        open={Boolean(compose)}
        onClose={() => !saving && setCompose(null)}
        anchorReference="anchorPosition"
        anchorPosition={compose ? { top: compose.anchor.top, left: compose.anchor.left } : undefined}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <Box className="comment-popover">
          <Typography variant="subtitle2">
            {compose?.quotedText ? 'Comment on selection' : 'Comment on chapter'}
          </Typography>
          {compose?.quotedText && (
            <Typography variant="caption" color="text.secondary" className="comment-quote">
              {`“${compose.quotedText}”`}
            </Typography>
          )}
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            size="small"
            label="Comment"
            value={body}
            onChange={(event) => setBody(event.target.value.slice(0, MAX_BODY_LENGTH))}
            disabled={saving}
          />
          {error && !view && <Alert severity="error">{error}</Alert>}
          <Box className="comment-popover-actions">
            <Button size="small" onClick={() => setCompose(null)} disabled={saving}>
              Cancel
            </Button>
            <Button size="small" variant="contained" onClick={submitComment} disabled={saving}>
              {saving ? 'Saving…' : 'Comment'}
            </Button>
          </Box>
        </Box>
      </Popover>

      <Popover
        open={Boolean(view)}
        onClose={() => setView(null)}
        anchorReference="anchorPosition"
        anchorPosition={view ? { top: view.anchor.top, left: view.anchor.left } : undefined}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        {view && (
          <Box className="comment-popover">
            <Typography variant="subtitle2">{view.comment.authorUsername}</Typography>
            {view.comment.quotedText && (
              <Typography variant="caption" color="text.secondary" className="comment-quote">
                {`“${view.comment.quotedText}”`}
              </Typography>
            )}
            <Typography variant="body2">{view.comment.body}</Typography>
            {error && <Alert severity="error">{error}</Alert>}
            <Box className="comment-popover-actions">
              {canResolve && (
                <Tooltip title="Resolve comment">
                  <IconButton aria-label="Resolve comment" size="small" onClick={resolveViewed}>
                    <CheckIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              <IconButton aria-label="Close comment" size="small" onClick={() => setView(null)}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>
        )}
      </Popover>

      <Menu
        anchorEl={chapterMenu}
        open={Boolean(chapterMenu)}
        onClose={() => setChapterMenu(null)}
      >
        {chapterComments.map((comment) => (
          <MenuItem
            key={comment.id}
            className="comment-chapter-item"
            onClick={() => {
              const box = chapterMenu.getBoundingClientRect()
              setChapterMenu(null)
              setView({
                comment,
                anchor: { left: box.left, top: box.bottom },
              })
            }}
          >
            <ListItemText
              primary={comment.authorUsername}
              secondary={comment.body}
              slotProps={{ secondary: { noWrap: true } }}
            />
          </MenuItem>
        ))}
      </Menu>

      <Snackbar open={tipOpen} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert
          severity="info"
          onClose={dismissTip}
          action={(
            <Button color="inherit" size="small" onClick={dismissTip}>
              Got it
            </Button>
          )}
        >
          Highlight text and right click to leave a comment
        </Alert>
      </Snackbar>
    </>
  )
}

export default CommentTools
export { TIP_STORAGE_PREFIX, MAX_BODY_LENGTH }
