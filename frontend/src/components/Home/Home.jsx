import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import { Box, Button, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import logo from '../../assets/logo.png'
import { useAuth } from '../../auth/useAuth'
import MyStories from '../MyStories/MyStories'
import './Home.css'

// What ForkLore does, shown in three short points under the buttons
const FEATURES = [
  {
    Icon: AccountTreeOutlinedIcon,
    title: 'Branch',
    text: 'Write chapters and the choices that connect them.',
  },
  {
    Icon: GroupsOutlinedIcon,
    title: 'Collaborate',
    text: 'Invite editors and commenters to write with you live.',
  },
  {
    Icon: AutoStoriesOutlinedIcon,
    title: 'Read',
    text: 'Readers pick where the tale goes next.',
  },
]

/**
 * Home page. A logged-out visitor sees the logo, a short pitch and buttons to log in or create an
 * account. A logged-in user sees their stories.
 */
function Home() {
  const { user } = useAuth()

  if (user) {
    return <MyStories />
  }

  return (
    <Box component="main" className="home-hero">
      <img src={logo} alt="ForkLore logo" className="home-logo brand-logo" />
      <Typography variant="h3" component="h1" className="home-title">
        Welcome to ForkLore
      </Typography>
      <Typography variant="body1" className="home-pitch">
        Write branching stories, fork them, and let readers choose where the tale goes next.
      </Typography>
      <Box className="home-actions">
        <Button component={RouterLink} to="/login" variant="contained" size="large">
          Log in
        </Button>
        <Button component={RouterLink} to="/signup" variant="outlined" size="large">
          Create account
        </Button>
      </Box>
      <Box component="ul" className="home-features">
        {FEATURES.map(({ Icon, title, text }) => (
          <li key={title} className="home-feature">
            <Icon className="home-feature-icon" aria-hidden="true" />
            <Typography variant="subtitle2" component="span" className="home-feature-title">
              {title}
            </Typography>
            <Typography variant="caption" component="span" className="home-feature-text">
              {text}
            </Typography>
          </li>
        ))}
      </Box>
    </Box>
  )
}

export default Home
