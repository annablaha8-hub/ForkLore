import { Button, Typography } from '@mui/material'
import { useState } from 'react'
import { useLocation, useParams } from 'react-router'

import AddNodeDialog from './AddNodeDialog'
import StoryGraph from './StoryGraph'
import { useStoryGraph } from './useStoryGraph'

/**
 * Standalone story page. Clicking a story on the home page opens this route.
 * fromNodeId passed to the dialog is null only while the story has no chapters.
 */
function StoryGraphPage() {
  const { storyId } = useParams()
  const { state } = useLocation()
  const { nodes, edges, error, isLoading, addChapter } = useStoryGraph(storyId)
  const [selectedNodeId, setSelectedNodeId] = useState(null)
  // null means the dialog is closed. A number is the chapter being branched from.
  // The opening-chapter form is a separate flag so null is not used for both.
  const [branchFromNodeId, setBranchFromNodeId] = useState(null)
  const [isOpeningFormOpen, setIsOpeningFormOpen] = useState(false)

  const title = state?.title || 'Story'

  return (
    <main style={{ padding: 24 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        {title}
      </Typography>
      {isLoading && <p>Loading chapters...</p>}
      {error && <p role="alert">{error}</p>}
      {!isLoading && !error && nodes.length === 0 && (
        <Button variant="contained" onClick={() => setIsOpeningFormOpen(true)}>
          Add opening chapter
        </Button>
      )}
      {!isLoading && !error && nodes.length > 0 && (
        <div className="story-graph-page">
          <StoryGraph
            nodes={nodes}
            edges={edges}
            layout="full"
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
            onAddBranch={setBranchFromNodeId}
          />
        </div>
      )}
      <AddNodeDialog
        open={isOpeningFormOpen}
        fromNodeId={null}
        onClose={() => setIsOpeningFormOpen(false)}
        onSubmit={addChapter}
      />
      <AddNodeDialog
        open={branchFromNodeId != null}
        fromNodeId={branchFromNodeId}
        onClose={() => setBranchFromNodeId(null)}
        onSubmit={addChapter}
      />
    </main>
  )
}

export default StoryGraphPage
