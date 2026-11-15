import HomeIcon from '@mui/icons-material/Home'
import { Alert, Box, Button, CircularProgress, Paper, ThemeProvider, Typography } from '@mui/material'
import { useEffect, useRef } from 'react'
import { Link as RouterLink, useLocation, useParams, useSearchParams } from 'react-router'

import logo from '../../assets/logo.png'
import { useAuth } from '../../auth/useAuth'
import UserMenu from '../UserMenu/UserMenu'
import ChapterText from './ChapterText'
import readerLightTheme from './readerTheme'
import { useChapter, useStoryReader } from './useStoryReader'
import './StoryReader.css'

/**
 * Story viewer at /stories/:storyId/read. Shows one chapter at a time on a centered page sized to
 * the screen, with a button for each choice at the end. The chapter scrolls inside the page. The
 * open chapter is kept in the URL as ?node= so the browser's back button returns to the previous
 * chapter.
 */
function StoryReaderPage() {
  const { storyId } = useParams()
  const { user } = useAuth()
  const location = useLocation()

  return (
    <ThemeProvider theme={readerLightTheme}>
      <Box
        className="reader"
        sx={{ bgcolor: 'background.default', color: 'text.primary', fontFamily: 'fontFamily' }}
      >
        {user ? (
          <StoryReader storyId={Number(storyId)} fallbackTitle={location.state?.title} />
        ) : (
          <>
            <ReaderBar title={location.state?.title} />
            <Paper className="reader-page reader-message">
              <Typography>Log in to read this story.</Typography>
              <Button component={RouterLink} to="/login" variant="contained">
                Log in
              </Button>
            </Paper>
          </>
        )}
      </Box>
    </ThemeProvider>
  )
}

/**
 * The reader for a logged-in user.
 *
 * @param storyId the story to read
 * @param fallbackTitle title passed from the story list, shown until the story loads
 */
function StoryReader({ storyId, fallbackTitle }) {
  const { story, nodes, edges, error, isLoading } = useStoryReader(storyId)
  const [searchParams, setSearchParams] = useSearchParams()
  const startNodeId = findStartNodeId(story, nodes, edges)
  const nodeId = isLoading ? null : findOpenNodeId(searchParams.get('node'), nodes, startNodeId)
  const pageRef = useRef(null)

  // Each chapter starts at the top of the page.
  useEffect(() => {
    if (pageRef.current) {
      pageRef.current.scrollTop = 0
    }
  }, [nodeId])

  const openChapter = (id) => setSearchParams({ node: String(id) })
  const title = story?.title ?? fallbackTitle

  let body
  if (isLoading) {
    body = <Loading />
  } else if (error) {
    body = <Alert severity="error">{error}</Alert>
  } else if (nodeId == null) {
    body = <Typography className="reader-message">This story has no chapters yet.</Typography>
  } else {
    body = (
      <Chapter
        storyId={storyId}
        nodeId={nodeId}
        nodes={nodes}
        edges={edges}
        onChoose={openChapter}
        onRestart={() => openChapter(startNodeId)}
      />
    )
  }

  return (
    <>
      <ReaderBar title={title} showUserMenu />
      <Paper ref={pageRef} className="reader-page" elevation={2}>
        {body}
      </Paper>
    </>
  )
}

/**
 * One chapter: its title, its text and the choices leading out of it.
 *
 * @param nodes every chapter in the story, used to name choices that have no text
 * @param edges every choice in the story; only those leaving this chapter are shown
 * @param onChoose called with the chapter id a choice leads to
 * @param onRestart called when the reader starts over from the end of the story
 */
function Chapter({ storyId, nodeId, nodes, edges, onChoose, onRestart }) {
  const { chapter, error, isLoading } = useChapter(storyId, nodeId)

  if (isLoading) {
    return <Loading />
  }
  if (error) {
    return <Alert severity="error">{error}</Alert>
  }

  const choices = edges
    .filter((edge) => edge.fromNodeId === nodeId)
    .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id)

  return (
    <article aria-labelledby="reader-chapter-title" className="reader-chapter">
      <Typography id="reader-chapter-title" variant="h5" component="h1" className="reader-title">
        {chapter.title}
      </Typography>
      {chapter.content?.trim() ? (
        <ChapterText key={nodeId} markdown={chapter.content} />
      ) : (
        <Typography color="text.secondary" fontStyle="italic">
          This chapter has no text yet.
        </Typography>
      )}

      {choices.length > 0 ? (
        <Box component="nav" aria-label="Choices" className="reader-choices">
          {choices.map((edge) => (
            <Button
              key={edge.id}
              variant="contained"
              className="reader-choice"
              onClick={() => onChoose(edge.toNodeId)}
            >
              {choiceText(edge, nodes)}
            </Button>
          ))}
        </Box>
      ) : (
        <Box className="reader-end">
          <Typography variant="h6" component="p">The End</Typography>
          <Box className="reader-choices">
            <Button variant="contained" className="reader-choice" onClick={onRestart}>
              Read again
            </Button>
            <Button variant="outlined" className="reader-choice" component={RouterLink} to="/">
              Back to stories
            </Button>
          </Box>
        </Box>
      )}
    </article>
  )
}

/**
 * Banner styled like the home page's, with the story title and a way home. It is folded away
 * until the pointer is over the space above the page or one of its buttons has keyboard focus.
 * Then it slides down and pushes the page down with it.
 *
 * @param showUserMenu whether to show the account menu, which needs a logged-in user
 */
function ReaderBar({ title, showUserMenu = false }) {
  return (
    <Box className="reader-top">
      <Box className="reader-bar-slot">
        <Box className="reader-bar-clip">
          <Box component="header" className="reader-bar">
            <Box className="reader-bar-text">
              <img src={logo} alt="ForkLore logo" className="reader-bar-logo" />
              <Typography variant="h6" component="p" noWrap className="reader-bar-title">
                {title}
              </Typography>
            </Box>
            <Box className="reader-bar-actions">
              <Button
                component={RouterLink}
                to="/"
                variant="contained"
                startIcon={<HomeIcon />}
                className="reader-bar-home"
              >
                Stories
              </Button>
              {showUserMenu && <UserMenu />}
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

function Loading() {
  return (
    <Box className="reader-message">
      <CircularProgress aria-label="Loading" />
    </Box>
  )
}

/** The text on a choice button. A choice without text is named after the chapter it leads to. */
function choiceText(edge, nodes) {
  if (edge.label?.trim()) {
    return edge.label
  }
  const destination = nodes.find((node) => node.id === edge.toNodeId)
  return destination ? `Go to ${destination.title}` : 'Continue'
}

/** The opening chapter, or the first chapter nothing leads to when none is recorded. */
function findStartNodeId(story, nodes, edges) {
  if (story?.startNodeId != null && nodes.some((node) => node.id === story.startNodeId)) {
    return story.startNodeId
  }
  const opening = nodes.find((node) => !edges.some((edge) => edge.toNodeId === node.id))
  return opening?.id ?? nodes[0]?.id ?? null
}

/** The chapter named in the URL if it is in this story, otherwise the opening chapter. */
function findOpenNodeId(nodeParam, nodes, startNodeId) {
  const requested = Number(nodeParam)
  if (nodeParam != null && nodes.some((node) => node.id === requested)) {
    return requested
  }
  return startNodeId
}

export default StoryReaderPage
