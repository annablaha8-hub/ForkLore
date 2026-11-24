import { IconButton, Menu, MenuItem, Tooltip } from '@mui/material'
import AccountCircleIcon from '@mui/icons-material/AccountCircle'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuth } from '../../auth/useAuth'

/**
 * User icon button that opens the settings and logout menu.
 * Logging out clears the user and returns to the logged-out home page.
 */
function UserMenu() {
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const [anchorEl, setAnchorEl] = useState(null)

  // Closes the menu and opens the settings page
  const handleSettings = () => {
    handleClose()
    navigate('/settings')
  }

  // Closes the menu without doing anything else
  const handleClose = () => setAnchorEl(null)

  // Logs the user out of the app and returns to the logged-out home page
  const handleLogout = () => {
    handleClose()
    setUser(null)
    navigate('/')
  }

  return (
    <>
      <Tooltip title="Account">
        <IconButton
          onClick={(event) => setAnchorEl(event.currentTarget)}
          aria-label="open account menu"
          color="inherit"
          size="large"
        >
          <AccountCircleIcon fontSize="large" aria-hidden="true" />
        </IconButton>
      </Tooltip>
      <Menu
        id="account-menu"
        anchorEl={anchorEl}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        keepMounted
        open={Boolean(anchorEl)}
        onClose={handleClose}
      >
        <MenuItem onClick={handleSettings}>Settings</MenuItem>
        <MenuItem onClick={handleLogout}>Logout</MenuItem>
      </Menu>
    </>
  )
}

export default UserMenu
