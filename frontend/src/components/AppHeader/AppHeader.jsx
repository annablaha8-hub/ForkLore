import { Box, Button, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useLocation } from 'react-router'

import { useAuth } from '../../auth/useAuth'
import logo from '../../assets/logo.png'
import UserMenu from '../UserMenu/UserMenu'
import '../Home/Home.css'

// The header never fades below this, so the user icon stays easy to find
const MIN_HEADER_OPACITY = 0.3
// Number of pixels of scrolling over which the header fades out
const HEADER_FADE_DISTANCE = 300

/**
 * Banner shown at the top of the pages a user browses. It links to discovery and, when logged in,
 * the user's stories and account menu. The banner stays at the top of the page and fades as the
 * page scrolls; CSS brings it back to full strength while the pointer is over it.
 *
 * @param title the page heading shown next to the logo
 * @param subtitle the line of text under the heading
 * @param children extra actions, such as a create button, shown before the navigation buttons
 */
function AppHeader({ title, subtitle, children }) {
  const { pathname } = useLocation()
  const { user } = useAuth()
  // How visible the banner is, from 1 at the top of the page down to MIN_HEADER_OPACITY
  const [headerOpacity, setHeaderOpacity] = useState(1)

  // Fades the banner as the user scrolls down
  useEffect(() => {
    const handleScroll = () => {
      setHeaderOpacity(Math.max(MIN_HEADER_OPACITY, 1 - window.scrollY / HEADER_FADE_DISTANCE))
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <Box className="home-banner" style={{ '--header-opacity': headerOpacity }}>
      <Box className="home-banner-text">
        <RouterLink to="/" aria-label="ForkLore discovery">
          <img src={logo} alt="" className="home-logo-small" />
        </RouterLink>
        <Box>
          <Typography variant="h4" component="h1" className="home-welcome">
            {title}
          </Typography>
          {subtitle && <Typography className="home-subtitle">{subtitle}</Typography>}
        </Box>
      </Box>
      <Box className="home-banner-actions">
        {children}
        <Button
          component={RouterLink}
          to={user ? '/' : '/discover'}
          className="home-create"
          aria-current={pathname === '/' || pathname === '/discover' ? 'page' : undefined}
        >
          Discover
        </Button>
        {user ? (
          <>
            <Button
              component={RouterLink}
              to="/my-stories"
              className="home-create"
              aria-current={pathname === '/my-stories' ? 'page' : undefined}
            >
              My stories
            </Button>
            <UserMenu />
          </>
        ) : (
          <>
            <Button component={RouterLink} to="/login" className="home-create">
              Log in
            </Button>
            <Button component={RouterLink} to="/signup" className="home-create">
              Create account
            </Button>
          </>
        )}
      </Box>
    </Box>
  )
}

export default AppHeader
