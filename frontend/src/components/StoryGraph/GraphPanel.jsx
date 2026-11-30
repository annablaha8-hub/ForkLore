import { Box } from '@mui/material'

import StoryGraph from './StoryGraph'
import StoryPresence from './StoryPresence'
import './StoryGraph.css'

/**
 * Right-hand panel that holds the chapter graph. The page decides when it is collapsed; a
 * collapsed panel stays mounted, only hidden, so it keeps its scroll position.
 * It takes the same props as StoryGraph, without layout, plus hidden.
 */
function GraphPanel({
  hidden = false,
  readOnly = false,
  nodes,
  edges,
  selectedNodeId,
  storyCollaborators = [],
  chapterTitles = {},
  viewersByNode = new Map(),
  onSelectNode,
  onAddBranch,
  onDeleteNode,
  onConnectNode,
}) {
  return (
    <Box component="aside" aria-label="Story graph" hidden={hidden} className="graph-panel">
      <Box className="graph-panel-body">
        <Box className="graph-panel-presence">
          <StoryPresence
            collaborators={storyCollaborators}
            chapterTitles={chapterTitles}
          />
        </Box>

        <StoryGraph
          readOnly={readOnly}
          nodes={nodes}
          edges={edges}
          layout="compact"
          selectedNodeId={selectedNodeId}
          viewersByNode={viewersByNode}
          onSelectNode={onSelectNode}
          onAddBranch={onAddBranch}
          onDeleteNode={onDeleteNode}
          onConnectNode={onConnectNode}
        />
      </Box>
    </Box>
  )
}

export default GraphPanel
