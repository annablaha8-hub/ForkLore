import { Box, Button, Container, Typography } from '@mui/material'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Link as RouterLink, useLocation, useNavigate, useParams, useSearchParams,
} from 'react-router'

import logo from '../../assets/logo.png'
import { useAuth } from '../../auth/useAuth'
import NodeEditorPanel from '../NodeEditor/NodeEditorPanel'
import UnsavedChangesDialog from '../NodeEditor/UnsavedChangesDialog'
import { useNodeEditor } from '../NodeEditor/useNodeEditor'
import UserMenu from '../UserMenu/UserMenu'
import '../Home/Home.css'
import AddNodeDialog from './AddNodeDialog'
import GraphPanel from './GraphPanel'
import PanelDivider from './PanelDivider'
import { findIncomingEdges } from './layoutStoryGraph'
import { useStory } from './useStory'
import { useStoryGraph } from './useStoryGraph'
import './StoryGraph.css'

const COLLAPSED_STORAGE_KEY = 'story-collapsed-panel'

/** The panel collapsed last time: "editor", "graph" or null. Storage can be unavailable. */
function readCollapsed() {
  try {
    const value = localStorage.getItem(COLLAPSED_STORAGE_KEY)
    return value === 'editor' || value === 'graph' ? value : null
  } catch {
    return null
  }
}

const CANNOT_SAVE_MESSAGE =
  'Give the chapter a title and keep the text within the size limit to save it, or discard the changes.'

/**
 * Story page at /stories/:storyId. Clicking a story on the home page opens this route.
 *
 * The chapter text is edited on the left and the graph sits on the right. The open chapter is
 * the ?node= query value; without one, the story's opening chapter is shown. Moving to another
 * chapter, or leaving through the page's own links, asks first when there are unsaved edits.
 * Either panel can be collapsed, one at a time, so one is always showing.
 * fromNodeId passed to the dialog is null only while the story has no chapters.
 */
function StoryGraphPage() {
  const { storyId } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const { story, isLoading: isStoryLoading } = useStory(storyId)
  const {
    nodes, edges, error, isLoading: isGraphLoading, addChapter, updateChapter, updateChoice,
  } = useStoryGraph(storyId)
  // null means the dialog is closed. A number is the chapter being branched from.
  // The opening-chapter form is a separate flag so null is not used for both.
  const [branchFromNodeId, setBranchFromNodeId] = useState(null)
  const [isOpeningFormOpen, setIsOpeningFormOpen] = useState(false)
  // Which panel is collapsed: "editor", "graph", or null when both are open.
  const [collapsed, setCollapsedState] = useState(readCollapsed)
  // Where the person was heading when unsaved edits stopped them: { nodeId } or { path }.
  const [pending, setPending] = useState(null)

  const isLoading = isGraphLoading || isStoryLoading
  const activeNodeId = findActiveNodeId(searchParams.get('node'), story, nodes, edges)
  const incomingEdges = useMemo(
    () => (isLoading ? undefined : findIncomingEdges(activeNodeId, edges)),
    [activeNodeId, edges, isLoading],
  )
  const chapterTitles = useMemo(
    () => Object.fromEntries(nodes.map((node) => [node.id, node.title])),
    [nodes],
  )
  const editor = useNodeEditor(storyId, isLoading ? null : activeNodeId, incomingEdges, {
    onNodeSaved: updateChapter,
    onEdgeSaved: updateChoice,
  })
  const { isDirty, isValid, discard, save, isSaving, saveError } = editor

  const title = story?.title || state?.title || 'Story'

  // The browser's own prompt is the only protection when the tab is closed or reloaded.
  useEffect(() => {
    if (!isDirty) {
      return undefined
    }
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  const setCollapsed = useCallback((panel) => {
    setCollapsedState(panel)
    try {
      localStorage.setItem(COLLAPSED_STORAGE_KEY, panel ?? '')
    } catch {
      // The choice just is not remembered next time.
    }
  }, [])

  // Opening a chapter brings the editor back if it was collapsed, since that is where it opens.
  const openNode = useCallback((nodeId) => {
    setSearchParams({ node: String(nodeId) })
    setCollapsed(collapsed === 'editor' ? null : collapsed)
  }, [collapsed, setCollapsed, setSearchParams])

  /** Opens a chapter, asking first if the open one has unsaved edits. */
  const selectNode = useCallback((nodeId) => {
    if (nodeId === activeNodeId) {
      return
    }
    if (isDirty) {
      setPending({ nodeId })
    } else {
      openNode(nodeId)
    }
  }, [activeNodeId, isDirty, openNode])

  /** Click handler for the page's own links to other pages. */
  const guardLink = (path) => (event) => {
    if (isDirty) {
      event.preventDefault()
      setPending({ path })
    }
  }

  const continuePending = () => {
    if (pending.path != null) {
      navigate(pending.path)
    } else {
      openNode(pending.nodeId)
    }
    setPending(null)
  }

  const handleSaveAndContinue = async () => {
    if (await save()) {
      continuePending()
    }
  }

  const handleDiscardAndContinue = () => {
    discard()
    continuePending()
  }

  /** Adds a chapter, then opens it so it can be written straight away. */
  const handleAddChapter = async (details) => {
    const created = await addChapter(details)
    selectNode(created.node.id)
    return created
  }

  return (
    <Container maxWidth={false} className="home story-page">
      <Box className="home-banner">
        <Box className="home-banner-text">
          <RouterLink to="/" aria-label="Back to stories" onClick={guardLink('/')}>
            <img src={logo} alt="" className="home-logo-small" />
          </RouterLink>
          <Box>
            <Typography variant="h4" component="h1" className="home-welcome">
              {title}
            </Typography>
            <Typography className="home-subtitle">
              Write a chapter on the left, or pick another one from the graph.
            </Typography>
          </Box>
        </Box>
        <Box className="home-banner-actions">
          <Button component={RouterLink} to="/" className="home-create" onClick={guardLink('/')}>
            Your stories
          </Button>
          {user ? <UserMenu /> : (
            <Button component={RouterLink} to="/login" variant="contained" onClick={guardLink('/login')}>
              Log in
            </Button>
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
      </Box>
      {!isLoading && !error && nodes.length > 0 && (
        <Box className={collapsed ? `story-workspace story-workspace-${collapsed}-collapsed` : 'story-workspace'}>
          <Box className="story-editor-column" hidden={collapsed === 'editor'}>
            <NodeEditorPanel nodeId={activeNodeId} editor={editor} chapterTitles={chapterTitles} />
          </Box>
          <PanelDivider
            collapsed={collapsed}
            onCollapse={setCollapsed}
            onExpand={() => setCollapsed(null)}
          />
          <GraphPanel
            hidden={collapsed === 'graph'}
            nodes={nodes}
            edges={edges}
            selectedNodeId={activeNodeId}
            onSelectNode={selectNode}
            onAddBranch={setBranchFromNodeId}
          />
        </Box>
      )}
      <AddNodeDialog
        open={isOpeningFormOpen}
        fromNodeId={null}
        onClose={() => setIsOpeningFormOpen(false)}
        onSubmit={handleAddChapter}
      />
      <AddNodeDialog
        open={branchFromNodeId != null}
        fromNodeId={branchFromNodeId}
        onClose={() => setBranchFromNodeId(null)}
        onSubmit={handleAddChapter}
      />
      <UnsavedChangesDialog
        open={pending != null}
        isSaving={isSaving}
        error={saveError || (isValid ? '' : CANNOT_SAVE_MESSAGE)}
        canSave={isValid}
        onSave={handleSaveAndContinue}
        onDiscard={handleDiscardAndContinue}
        onCancel={() => setPending(null)}
      />
    </Container>
  )
}

/**
 * The chapter to show: the one named in the URL if it is in this story, otherwise the story's
 * opening chapter. Without a recorded opening chapter, the first chapter nothing leads to is used.
 */
function findActiveNodeId(nodeParam, story, nodes, edges) {
  const requested = Number(nodeParam)
  if (nodeParam != null && nodes.some((node) => node.id === requested)) {
    return requested
  }
  if (story?.startNodeId != null && nodes.some((node) => node.id === story.startNodeId)) {
    return story.startNodeId
  }
  const opening = nodes.find((node) => !edges.some((edge) => edge.toNodeId === node.id))
  return opening?.id ?? nodes[0]?.id ?? null
}

export default StoryGraphPage
