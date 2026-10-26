import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { useState } from 'react'

/**
 * Form for a new chapter.
 *
 * @param open whether the dialog is visible
 * @param fromNodeId null only for the opening chapter, which has no incoming choice.
 *   For every other chapter it is the id of the chapter the new one branches from.
 * @param onClose called after cancel or a successful save. Ignored while a save is in flight.
 * @param onSubmit called with { fromNodeId, title, label }. label is null for the opening chapter.
 */
function AddNodeDialog({ open, fromNodeId, onClose, onSubmit }) {
  const [title, setTitle] = useState('')
  const [label, setLabel] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const isOpeningChapter = fromNodeId == null

  const resetForm = () => {
    setTitle('')
    setLabel('')
    setError('')
  }

  /** Clears the fields and closes. A click on Cancel during a save does nothing. */
  const handleClose = () => {
    if (isSubmitting) {
      return
    }
    resetForm()
    onClose()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await onSubmit({
        fromNodeId,
        title,
        label: isOpeningChapter ? null : label,
      })
      resetForm()
      onClose()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to add the chapter.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit}>
        <DialogTitle>{isOpeningChapter ? 'Add opening chapter' : 'Add a branch'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          {!isOpeningChapter && (
            <TextField
              required
              autoFocus
              id="branch-label"
              label="Choice text"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              disabled={isSubmitting}
              helperText="What the reader clicks to reach this chapter."
            />
          )}
          <TextField
            required
            autoFocus={isOpeningChapter}
            id="chapter-title"
            label="Chapter title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={isSubmitting}
          />
          {error && <p role="alert">{error}</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Adding...' : 'Add chapter'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default AddNodeDialog
