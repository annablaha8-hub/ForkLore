import { Box, Typography } from '@mui/material'

import AppHeader from '../AppHeader/AppHeader'
import './PageLayout.css'

/**
 * The frame every app page shares: the top bar, then a heading row with the page title, a short
 * line under it and the page's own buttons, then the page content.
 *
 * @param title the page heading
 * @param titleAdornment shown right after the heading, such as a count
 * @param subtitle the line of text under the heading
 * @param actions the page's buttons, shown at the end of the heading row
 * @param layout "default" for a centered column, "narrow" for a settings-style column, or
 *   "workspace" for a page that fills the screen and scrolls inside its own panels. A workspace
 *   keeps the line under the heading to one row and shows all of it on hover.
 * @param className extra class for the page
 * @param onNavigate passed to AppHeader so the page can guard its links
 */
function PageLayout({
  title,
  titleAdornment,
  subtitle,
  actions,
  layout = 'default',
  className,
  onNavigate,
  children,
}) {
  const isWorkspace = layout === 'workspace'
  const pageClassName = ['app-page', `app-page-${layout}`, className].filter(Boolean).join(' ')

  return (
    <Box className={pageClassName}>
      <AppHeader onNavigate={onNavigate} />
      <Box component="main" className="page-main">
        <Box className="page-header">
          <Box className="page-header-text">
            <Box className="page-title-row">
              <Typography variant="h4" component="h1" className="page-title">
                {title}
              </Typography>
              {titleAdornment}
            </Box>
            {subtitle && (
              <Typography
                variant="body2"
                className="page-subtitle"
                title={isWorkspace && typeof subtitle === 'string' ? subtitle : undefined}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
          {actions && <Box className="page-header-actions">{actions}</Box>}
        </Box>
        {children}
      </Box>
    </Box>
  )
}

export default PageLayout
