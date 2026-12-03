import CloseIcon from '@mui/icons-material/Close'
import { Dialog, DialogContent, DialogTitle, IconButton } from '@mui/material'

/*
 * A dialog that displays help content for a page. It has a title, content, and a close button.
 */
function HelpDialog({ open, onClose, title, children }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="help-dialog-title"
      aria-describedby="help-dialog-content"
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle
        id="help-dialog-title"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
      >
        {title} help
        <IconButton aria-label="Close help" onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent id="help-dialog-content" dividers>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export default HelpDialog
