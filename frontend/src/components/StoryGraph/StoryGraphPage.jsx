import { Box, Button, Container, Typography } from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router'

import logo from '../../assets/logo.png'
import { useAuth } from '../../auth/useAuth'
import UserMenu from '../UserMenu/UserMenu'
import '../Home/Home.css'
import AddNodeDialog from './AddNodeDialog'
import StoryGraph from './StoryGraph'
import { useStoryGraph } from './useStoryGraph'
import './StoryGraph.css'

/**
 * Standalone story page at /stories/:storyId. Clicking a story on the home page opens this route.
 *
 * The title comes from navigation state because there is no single-story request yet.
 * Selecting a chapter only highlights it; opening the editor comes later.
 * fromNodeId passed to the dialog is null only while the story has no chapters.
 */
function StoryGraphPage() {
  const { storyId } = useParams()
  const { state } = useLocation()
  const { user } = useAuth()
  const { nodes, edges, error, isLoading, addChapter } = useStoryGraph(storyId)
  const [selectedNodeId, setSelectedNodeId] = useState(null)
  // null means the dialog is closed. A number is the chapter being branched from.
  // The opening-chapter form is a separate flag so null is not used for both.
  const [branchFromNodeId, setBranchFromNodeId] = useState(null)
  const [isOpeningFormOpen, setIsOpeningFormOpen] = useState(false)

  const title = state?.title || 'Story'

  return (
    <Container maxWidth={false} className="home">
      <Box className="home-banner">
        <Box className="home-banner-text">
          <RouterLink to="/" aria-label="Back to stories">
            <img src={logo} alt="" className="home-logo-small" />
          </RouterLink>
          <Box>
            <Typography variant="h4" component="h1" className="home-welcome">
              {title}
            </Typography>
            <Typography className="home-subtitle">
              Choose a chapter, or add a branch.
            </Typography>
          </Box>
        </Box>
        <Box className="home-banner-actions">
          <Button component={RouterLink} to="/" className="home-create">
            Your stories
          </Button>
          {user ? <UserMenu /> : (
            <Button component={RouterLink} to="/login" variant="contained">Log in</Button>
          )}
        </Box>
      </Box>

      <Box className="story-graph-stage">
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
      </Box>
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
    </Container>
  )
}

export default StoryGraphPage
