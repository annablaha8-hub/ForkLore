import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { Box, IconButton } from '@mui/material'

import './StoryGraph.css'

/**
 * The thin line between the editor and the graph, with the buttons that collapse them.
 * Only one panel can be collapsed at a time, so while one is collapsed the only button offered
 * brings it back. That also means one panel is always on screen.
 *
 * @param collapsed which panel is collapsed: "editor", "graph", or null when both are open
 * @param onCollapse called with "editor" or "graph"
 * @param onExpand called to bring the collapsed panel back
 */
function PanelDivider({ collapsed, onCollapse, onExpand }) {
  return (
    <Box className="panel-divider">
      <Box className="panel-divider-buttons">
        {collapsed === null && (
          <>
            <IconButton size="small" aria-label="Collapse editor" onClick={() => onCollapse('editor')}>
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
            <IconButton size="small" aria-label="Collapse graph" onClick={() => onCollapse('graph')}>
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </>
        )}
        {collapsed === 'editor' && (
          <IconButton size="small" aria-label="Expand editor" onClick={onExpand}>
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        )}
        {collapsed === 'graph' && (
          <IconButton size="small" aria-label="Expand graph" onClick={onExpand}>
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
    </Box>
  )
}

export default PanelDivider
