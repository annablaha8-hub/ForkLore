import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Typography,
} from '@mui/material'

const ROLE_LABELS = {
  OWNER: 'Owner',
  EDITOR: 'Editor',
  COMMENTER: 'Commenter',
  VIEWER: 'Viewer',
  NONE: 'No access',
}

const ROLE_ABILITIES = {
  OWNER: 'can edit chapters and story details, and manage collaborators',
  EDITOR: 'can edit chapters and story details',
  COMMENTER: 'can comment but cannot edit',
  VIEWER: 'can read but cannot edit or comment',
  NONE: 'cannot open this story',
}

/** "Editor (can edit chapters and story details)". Unknown roles are shown by their name. */
function describeRole(role) {
  const label = ROLE_LABELS[role] ?? role ?? ''
  const ability = ROLE_ABILITIES[role]
  return ability ? `${label} (${ability})` : label
}

/**
 * Tells the user that someone changed what they may do in the story, lists the role they had and
 * the role they have now, and asks them to refresh the page so the editor matches.
 *
 * @param open whether the dialog is visible
 * @param previousRole the role before the change: "OWNER", "EDITOR", "COMMENTER", "VIEWER" or "NONE"
 * @param role the role now, in the same form
 * @param onRefresh reload the page
 * @param onClose keep working for now; closes the dialog without refreshing
 */
function AccessChangedDialog({ open, previousRole, role, onRefresh, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Your permissions changed</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Your permissions on this story have been changed.
        </DialogContentText>
        <Typography variant="body2" sx={{ mt: 1.5 }}>{`Previous role: ${describeRole(previousRole)}`}</Typography>
        <Typography variant="body2">{`New role: ${describeRole(role)}`}</Typography>
        <DialogContentText sx={{ mt: 1.5 }}>
          Refresh the page so the story matches your new permissions.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Later</Button>
        <Button variant="contained" onClick={onRefresh} autoFocus>Refresh page</Button>
      </DialogActions>
    </Dialog>
  )
}

export default AccessChangedDialog
