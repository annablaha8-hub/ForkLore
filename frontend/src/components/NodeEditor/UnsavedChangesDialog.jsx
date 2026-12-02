import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'

/**
 * Asks what to do with unsaved edits before the page moves to another chapter or leaves.
 *
 * @param open whether the dialog is visible
 * @param isSaving true while Save is running; the buttons are disabled until it finishes
 * @param error message from a failed save, or an empty string
 * @param canSave false when the edits cannot be saved as they are, which disables Save
 * @param onSave save the edits, then continue
 * @param onDiscard throw the edits away, then continue
 * @param onCancel stay on the current chapter with the edits kept
 */
function UnsavedChangesDialog({ open, isSaving, error, canSave = true, onSave, onDiscard, onCancel }) {
  return (
    <Dialog open={open} onClose={isSaving ? undefined : onCancel} fullWidth maxWidth="xs">
      <DialogTitle>Unsaved changes</DialogTitle>
      <DialogContent className="form-stack">
        <DialogContentText>
          This chapter has changes that have not been saved. Save them before you continue?
        </DialogContentText>
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={isSaving}>Cancel</Button>
        <Button color="error" onClick={onDiscard} disabled={isSaving}>Discard</Button>
        <Button variant="contained" onClick={onSave} disabled={isSaving || !canSave}>
          {isSaving ? 'Saving...' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default UnsavedChangesDialog
