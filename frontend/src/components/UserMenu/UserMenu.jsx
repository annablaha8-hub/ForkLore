import LogoutIcon from '@mui/icons-material/Logout'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import {
  Avatar,
  IconButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Tooltip,
} from '@mui/material'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuth } from '../../auth/useAuth'
import './UserMenu.css'

/**
 * Avatar button with the user's initial that opens the settings and logout menu.
 * Logging out clears the user and returns to the logged-out home page.
 */
function UserMenu() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const [anchorEl, setAnchorEl] = useState(null)
  const username = user?.username ?? ''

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
          size="small"
          className="user-menu-button"
        >
          <Avatar className="user-menu-avatar" aria-hidden="true">
            {username.charAt(0).toUpperCase() || '?'}
          </Avatar>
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
        {username && (
          <ListSubheader className="user-menu-header">
            Signed in as <strong>{username}</strong>
          </ListSubheader>
        )}
        <MenuItem onClick={handleSettings}>
          <ListItemIcon>
            <SettingsOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Settings</ListItemText>
        </MenuItem>
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Logout</ListItemText>
        </MenuItem>
      </Menu>
    </>
  )
}

export default UserMenu
