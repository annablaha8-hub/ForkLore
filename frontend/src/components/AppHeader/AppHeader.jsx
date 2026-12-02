import { Box, Button } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router'

import logo from '../../assets/logo.png'
import { useAuth } from '../../auth/useAuth'
import UserMenu from '../UserMenu/UserMenu'
import './AppHeader.css'

// The pages in the main navigation, and which paths count as being on each one
const NAV_LINKS = [
  { to: '/', label: 'My stories', isActive: (path) => path === '/' || path === '/my-stories' },
  { to: '/discover', label: 'Discover', isActive: (path) => path === '/discover' },
]

/**
 * Slim bar at the top of every app page. The logo leads home, "My stories" and "Discover" switch
 * between the two story lists, and the account menu sits at the end. A logged-out visitor sees a
 * "Log in" button instead of the navigation and account menu. The bar stays at the top while the
 * page scrolls.
 *
 * @param onNavigate optional; called with a link's path and returns its click handler, so a page
 *   with unsaved work can stop the navigation and ask first
 */
function AppHeader({ onNavigate }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const clickHandler = (path) => onNavigate?.(path)

  return (
    <Box component="header" className="app-bar">
      <Box className="app-bar-inner">
        <RouterLink to="/" className="app-brand" aria-label="ForkLore home" onClick={clickHandler('/')}>
          <img src={logo} alt="" className="app-brand-logo brand-logo" />
          <span className="app-brand-name" aria-hidden="true">ForkLore</span>
        </RouterLink>

        {user && (
          <Box component="nav" aria-label="Main" className="app-nav">
            {NAV_LINKS.map(({ to, label, isActive }) => (
              <Button
                key={to}
                component={RouterLink}
                to={to}
                size="small"
                className="app-nav-link"
                aria-current={isActive(pathname) ? 'page' : undefined}
                onClick={clickHandler(to)}
              >
                {label}
              </Button>
            ))}
          </Box>
        )}

        <Box className="app-bar-end">
          {user ? (
            <UserMenu />
          ) : (
            <Button
              component={RouterLink}
              to="/login"
              variant="contained"
              size="small"
              onClick={clickHandler('/login')}
            >
              Log in
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  )
}

export default AppHeader
