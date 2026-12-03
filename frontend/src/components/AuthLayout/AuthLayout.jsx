import { Box, Card, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import logo from '../../assets/logo.png'
import './AuthLayout.css'

/**
 * Centered card used by the log in and sign up pages: the logo (a link home), a heading, a short
 * line under it, then the form. A line under the card can link to the other page.
 *
 * @param title the page heading
 * @param subtitle the line under the heading
 * @param footer shown under the card, such as "Already have an account? Log in"
 */
function AuthLayout({ title, subtitle, footer, actions, children }) {
  return (
    <Box component="main" className="auth-page">
      <Card className="auth-card">
        <Box className="auth-card-header">
          <RouterLink to="/" aria-label="Back to home" className="auth-logo-link">
            <img src={logo} alt="ForkLore logo" className="auth-logo brand-logo" />
          </RouterLink>
          <Typography variant="h4" component="h1" className="auth-title">
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="body2" className="auth-subtitle">
              {subtitle}
            </Typography>
          )}
        </Box>
        {actions && <Box className="auth-card-actions">{actions}</Box>}
        {children}
      </Card>
      {footer && (
        <Typography variant="body2" className="auth-footer">
          {footer}
        </Typography>
      )}
    </Box>
  )
}

export default AuthLayout
