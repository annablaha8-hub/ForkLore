import { IconButton, Menu, MenuItem, Tooltip } from '@mui/material'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import { useState } from 'react'

/**
 * Three-dot button on a story card that opens a menu to edit or delete the story.
 *
 * Owners and editors can edit. Only the owner can delete, because the server refuses anyone else.
 * Nothing is rendered when the user can do neither, which is the case for viewers.
 *
 * @param story the story the card shows; its role decides which choices appear
 * @param onEdit called when "Edit" is chosen
 * @param onDelete called when "Delete" is chosen; the parent asks for confirmation
 */
function OptionsPopUp({ story, onEdit, onDelete }) {
  const [anchorEl, setAnchorEl] = useState(null)
  const canEdit = story.role !== 'viewer'
  const canDelete = story.role === 'owner'

  if (!canEdit && !canDelete) {
    return null
  }

  // Closes the menu, then runs the chosen action
  const choose = (action) => () => {
    setAnchorEl(null)
    action()
  }

  return (
    <>
      <Tooltip title="Story options">
        <IconButton
          size="small"
          aria-label={`Options for ${story.title}`}
          aria-haspopup="menu"
          onClick={(event) => setAnchorEl(event.currentTarget)}
        >
          <MoreVertIcon fontSize="small" aria-hidden="true" />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchorEl}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
      >
        {canEdit && <MenuItem onClick={choose(onEdit)}>Edit</MenuItem>}
        {canDelete && (
          <MenuItem onClick={choose(onDelete)} sx={{ color: 'error.main' }}>
            Delete
          </MenuItem>
        )}
      </Menu>
    </>
  )
}

export default OptionsPopUp
