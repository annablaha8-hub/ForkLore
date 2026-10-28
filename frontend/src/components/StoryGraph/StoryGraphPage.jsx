import {
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router'

import logo from '../../assets/logo.png'
import { useAuth } from '../../auth/useAuth'
import UserMenu from '../UserMenu/UserMenu'
import '../Home/Home.css'
import AddNodeDialog from './AddNodeDialog'
import ConnectNodeDialog from './ConnectNodeDialog'
import EditNodeDialog from './EditNodeDialog'
import StoryGraph from './StoryGraph'
import { useStoryGraph } from './useStoryGraph'
import './StoryGraph.css'

/**
 * Standalone story page at /stories/:storyId. Clicking a story on the home page opens this route.
 *
 * The title comes from navigation state because there is no single-story request yet.
 * The graph provides chapter editing, leaf deletion, and safe existing-node connections.
 * fromNodeId passed to the dialog is null only while the story has no chapters.
 */
function StoryGraphPage() {
  const { storyId } = useParams()
  const { state } = useLocation()
  const { user } = useAuth()
  const {
    nodes,
    edges,
    error,
    isLoading,
    addChapter,
    editChapter,
    removeChapter,
    connectChapters,
  } = useStoryGraph(storyId)
  const [selectedNodeId, setSelectedNodeId] = useState(null)
  // null means the dialog is closed. A number is the chapter being branched from.
  // The opening-chapter form is a separate flag so null is not used for both.
  const [branchFromNodeId, setBranchFromNodeId] = useState(null)
  const [isOpeningFormOpen, setIsOpeningFormOpen] = useState(false)
  const [editingNode, setEditingNode] = useState(null)
  const [deletingNode, setDeletingNode] = useState(null)
  const [connectingFromNode, setConnectingFromNode] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const title = state?.title || 'Story'
  const incomingNodeIds = new Set(edges.map((edge) => edge.toNodeId))
  // Determine which nodes are eligible for connection based on the current connectingFromNode and existing edges.
  const connectionCandidates = connectingFromNode
    ? nodes.filter((node) => (
        node.id !== connectingFromNode.id
        && incomingNodeIds.has(node.id)
        && !edges.some(
          (edge) => edge.fromNodeId === connectingFromNode.id && edge.toNodeId === node.id,
        )
      ))
    : []

  /**
   * Handles the deletion of a chapter by calling the removeChapter function from the useStoryGraph hook.
   */
  const handleDelete = async () => {
    if (!deletingNode) {
      return
    }
    setDeleteError('')
    setIsDeleting(true)
    try {
      await removeChapter(deletingNode.id)
      setDeletingNode(null)
    } catch (requestError) {
      setDeleteError(
        requestError instanceof Error ? requestError.message : 'Unable to delete the chapter.',
      )
    } finally {
      setIsDeleting(false)
    }
  }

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
              Choose a chapter, or add a branch. The start chapter cannot be deleted; only leaf
              chapters can be deleted. Connections between existing chapters require a destination
              that already has an incoming choice.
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
              onEditNode={(nodeId) => setEditingNode(nodes.find((node) => node.id === nodeId))}
              onDeleteNode={(nodeId) => {
                setDeleteError('')
                setDeletingNode(nodes.find((node) => node.id === nodeId))
              }}
              onConnectNode={(nodeId) => {
                setConnectingFromNode(nodes.find((node) => node.id === nodeId))
              }}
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
      <EditNodeDialog
        key={`edit-${editingNode?.id ?? 'closed'}`}
        node={editingNode}
        onClose={() => setEditingNode(null)}
        onSubmit={(changes) => editChapter(editingNode.id, changes)}
      />
      <ConnectNodeDialog
        key={`connect-${connectingFromNode?.id ?? 'closed'}`}
        sourceNode={connectingFromNode}
        candidates={connectionCandidates}
        onClose={() => setConnectingFromNode(null)}
        onSubmit={connectChapters}
      />
      <Dialog
        open={Boolean(deletingNode)}
        onClose={() => {
          if (!isDeleting) {
            setDeletingNode(null)
            setDeleteError('')
          }
        }}
      >
        <DialogTitle>Delete chapter?</DialogTitle>
        <DialogContent>
          <Typography>
            Delete “{deletingNode?.title}”? This also removes the choices leading to this leaf chapter.
          </Typography>
          {deleteError && <p role="alert">{deleteError}</p>}
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setDeletingNode(null)
              setDeleteError('')
            }}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button onClick={handleDelete} color="error" disabled={isDeleting}>
            {isDeleting ? 'Deleting...' : 'Delete chapter'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  )
}

export default StoryGraphPage
