import BookmarkIcon from '@mui/icons-material/Bookmark'
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder'
import CloseIcon from '@mui/icons-material/Close'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined'
import LightModeIcon from '@mui/icons-material/LightMode'
import TextDecreaseIcon from '@mui/icons-material/TextDecrease'
import TextIncreaseIcon from '@mui/icons-material/TextIncrease'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  Snackbar,
  ThemeProvider,
  Tooltip,
  Typography,
  useColorScheme,
} from '@mui/material'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link as RouterLink, useLocation, useParams, useSearchParams } from 'react-router'

import logo from '../../assets/logo.png'
import { useAuth } from '../../auth/useAuth'
import UserMenu from '../UserMenu/UserMenu'
import HelpButton from '../HelpButton/HelpButton'
import HelpContent from '../HelpDialog/HelpContent.jsx'
import HelpDialog from '../HelpDialog/HelpDialog'
import { HELP_CONTENT } from '../HelpDialog/helpContent'
import ChapterText from './ChapterText'
import { createReaderTheme } from './readerTheme'
import { lineMarkerBox, readTopLine, scrollToLine } from './topLine'
import { useBookmark, useChapter, useStoryReader } from './useStoryReader'
import './StoryReader.css'

// Text sizes the reader can step through, as multiples of the normal size.
const TEXT_SCALES = [0.85, 1, 1.15, 1.3, 1.5]
const DEFAULT_TEXT_SCALE_INDEX = 1

/**
 * Story viewer at /stories/:storyId/read. Shows one chapter at a time in a centered column that
 * scrolls, with reading settings beside it and choice buttons after the chapter text. The open
 * chapter is kept in the URL as ?node= so the browser's back button returns to the previous
 * chapter.
 *
 * The reader opens in the color mode chosen on the settings page. Switching mode here only lasts
 * until the reader is left, and does not change that setting.
 */
function StoryReaderPage() {
  const { storyId } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const { mode: savedMode, systemMode } = useColorScheme()
  const [modeOverride, setModeOverride] = useState(null)
  const mode = modeOverride ?? ((savedMode === 'system' ? systemMode : savedMode) || 'light')
  const [textScaleIndex, setTextScaleIndex] = useState(DEFAULT_TEXT_SCALE_INDEX)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [helpTitle, setHelpTitle] = useState('Story reader')
  const theme = useMemo(() => createReaderTheme(mode), [mode])
  const openHelp = (title) => {
    setHelpTitle(title || 'Story reader')
    setIsHelpOpen(true)
  }

  const settings = {
    mode,
    textScale: TEXT_SCALES[textScaleIndex],
    onToggleMode: () => setModeOverride(mode === 'light' ? 'dark' : 'light'),
    canGrowText: textScaleIndex < TEXT_SCALES.length - 1,
    canShrinkText: textScaleIndex > 0,
    onGrowText: () => setTextScaleIndex((index) => Math.min(index + 1, TEXT_SCALES.length - 1)),
    onShrinkText: () => setTextScaleIndex((index) => Math.max(index - 1, 0)),
  }

  return (
    <ThemeProvider theme={theme}>
      <Box
        className="reader"
        sx={{ bgcolor: 'background.default', color: 'text.primary', fontFamily: 'fontFamily' }}
      >
        {user ? (
          <StoryReader
            storyId={Number(storyId)}
            fallbackTitle={location.state?.title}
            settings={settings}
            onOpenHelp={openHelp}
          />
        ) : (
          <>
            <ReaderBar title={location.state?.title} onHelp={() => openHelp('Story reader')} />
            <Box className="reader-message">
              <Typography>Log in to read this story.</Typography>
              <Button component={RouterLink} to="/login" variant="contained" className="reader-choice">
                Log in
              </Button>
            </Box>
          </>
        )}
        <HelpDialog
          open={isHelpOpen}
          onClose={() => setIsHelpOpen(false)}
          title={helpTitle}
        >
          <HelpContent content={HELP_CONTENT.storyReader} />
        </HelpDialog>
      </Box>
    </ThemeProvider>
  )
}

/**
 * The reader for a logged-in user. The user's one bookmark in the story marks the line that was
 * at the top of the text when they saved it. Opening the story at its beginning offers to go
 * back to the bookmark.
 *
 * @param storyId the story to read
 * @param fallbackTitle title passed from the story list, shown until the story loads
 * @param settings the reading settings and their handlers, from StoryReaderPage
 */
function StoryReader({ storyId, fallbackTitle, settings, onOpenHelp }) {
  const { story, nodes, edges, error, isLoading } = useStoryReader(storyId)
  const [searchParams, setSearchParams] = useSearchParams()
  const startNodeId = findStartNodeId(story, nodes, edges)
  const nodeId = isLoading ? null : findOpenNodeId(searchParams.get('node'), nodes, startNodeId)
  const chapterState = useChapter(storyId, nodeId)
  const { chapter } = chapterState
  const scrollRef = useRef(null)
  const bookmarkState = useBookmark(storyId)
  const { bookmark } = bookmarkState
  // The line to scroll to once its chapter is on screen.
  const [pendingLine, setPendingLine] = useState(null)
  const [openedAtChapter] = useState(() => searchParams.has('node'))
  const [resumeDismissed, setResumeDismissed] = useState(false)
  const [notice, setNotice] = useState(null)
  const bookmarkedNode = nodes.find((node) => node.id === bookmark?.nodeId)
  const offerResume = Boolean(bookmarkedNode) && !openedAtChapter && !resumeDismissed

  // Each chapter starts at the top of the text.
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [nodeId])

  useEffect(() => {
    if (!pendingLine || pendingLine.nodeId !== nodeId || !chapter) {
      return undefined
    }
    // Wait a frame so the chapter text has been laid out before measuring it.
    const frame = requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollToLine(scrollRef.current, pendingLine)
      }
      setPendingLine(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [pendingLine, nodeId, chapter])

  const openChapter = (id) => {
    setResumeDismissed(true)
    setSearchParams({ node: String(id) })
  }

  const goToBookmark = () => {
    setResumeDismissed(true)
    if (!bookmarkedNode) {
      setNotice({ severity: 'error', message: 'The bookmarked chapter no longer exists.' })
      return
    }
    setPendingLine(bookmark)
    if (bookmark.nodeId !== nodeId) {
      setSearchParams({ node: String(bookmark.nodeId) })
    }
  }

  const bookmarkTopLine = async () => {
    setResumeDismissed(true)
    try {
      await bookmarkState.save({ nodeId, ...readTopLine(scrollRef.current) })
      setNotice({ severity: 'success', message: 'Bookmark saved' })
    } catch (saveError) {
      setNotice({ severity: 'error', message: saveError.message })
    }
  }

  const removeBookmark = async () => {
    setResumeDismissed(true)
    try {
      await bookmarkState.remove()
      setNotice({ severity: 'success', message: 'Bookmark removed' })
    } catch (removeError) {
      setNotice({ severity: 'error', message: removeError.message })
    }
  }
  const choices = edges
    .filter((edge) => edge.fromNodeId === nodeId)
    .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id)

  let content
  if (isLoading || chapterState.isLoading) {
    content = <Loading />
  } else if (error || chapterState.error) {
    content = <Alert severity="error">{error || chapterState.error}</Alert>
  } else if (nodeId == null) {
    content = <Typography className="reader-message">This story has no chapters yet.</Typography>
  } else if (chapter) {
    content = (
      <Chapter
        nodeId={nodeId}
        chapter={chapter}
        isEnd={choices.length === 0}
        bookmarkPlace={bookmark?.nodeId === nodeId ? bookmark : null}
        textScale={settings.textScale}
        scrollRef={scrollRef}
      />
    )
  }

  return (
    <>
      <ReaderBar
        title={story?.title ?? fallbackTitle}
        showUserMenu
        onHelp={() => onOpenHelp(story?.title ?? fallbackTitle)}
      />
      <Box className="reader-body">
        <Box
          ref={scrollRef}
          className="reader-scroll"
          style={{ '--reader-text-scale': settings.textScale }}
        >
          {content}
          {chapter && (
            choices.length > 0 ? (
              <Box component="nav" aria-label="Choices" className="reader-footer">
                {choices.map((edge) => (
                  <Button
                    key={edge.id}
                    variant="contained"
                    className="reader-choice"
                    onClick={() => openChapter(edge.toNodeId)}
                  >
                    {choiceText(edge, nodes)}
                  </Button>
                ))}
              </Box>
            ) : (
              <Box className="reader-footer">
                <Button variant="contained" className="reader-choice" onClick={() => openChapter(startNodeId)}>
                  Read again
                </Button>
                <Button variant="outlined" className="reader-choice" component={RouterLink} to="/">
                  Back to stories
                </Button>
              </Box>
            )
          )}
        </Box>
        <ReaderSettings
          {...settings}
          bookmark={{
            exists: Boolean(bookmark),
            canSave: Boolean(chapter),
            onSave: bookmarkTopLine,
            onGoTo: goToBookmark,
            onRemove: removeBookmark,
          }}
        />
      </Box>
      <Snackbar open={offerResume} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <Alert
          severity="info"
          action={(
            <>
              <Button color="inherit" size="small" onClick={goToBookmark}>
                Go to bookmark
              </Button>
              <IconButton
                color="inherit"
                size="small"
                aria-label="Dismiss"
                onClick={() => setResumeDismissed(true)}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </>
          )}
        >
          {`You have a bookmark in “${bookmarkedNode?.title}”.`}
        </Alert>
      </Snackbar>
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={3000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        {notice ? <Alert severity={notice.severity}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </>
  )
}

/**
 * One chapter's title and text. When this chapter holds the bookmark, a short mark sits at the
 * bookmarked word.
 *
 * @param isEnd whether no choices lead out of this chapter, so the story ends here
 * @param bookmarkPlace the bookmark when it is in this chapter, otherwise null
 * @param textScale the current text size, so the mark is remeasured when it changes
 * @param scrollRef the scrolling column that holds this chapter
 */
function Chapter({ nodeId, chapter, isEnd, bookmarkPlace, textScale, scrollRef }) {
  const [marker, setMarker] = useState(null)

  useEffect(() => {
    if (!bookmarkPlace || !scrollRef.current) {
      setMarker(null)
      return undefined
    }
    const placeMark = () => {
      setMarker(lineMarkerBox(scrollRef.current, bookmarkPlace))
    }
    // Wait a frame so the chapter text has been laid out before measuring it.
    const frame = requestAnimationFrame(placeMark)
    const text = scrollRef.current.querySelector('.reader-text')
    const resizeObserver = text && typeof ResizeObserver === 'function'
      ? new ResizeObserver(placeMark)
      : null
    resizeObserver?.observe(text)
    window.addEventListener('resize', placeMark)
    return () => {
      cancelAnimationFrame(frame)
      resizeObserver?.disconnect()
      window.removeEventListener('resize', placeMark)
    }
  }, [bookmarkPlace, textScale, nodeId, chapter, scrollRef])

  return (
    <article aria-labelledby="reader-chapter-title" className="reader-chapter">
      {marker && (
        <span
          className="reader-bookmark-mark"
          aria-hidden
          style={{ top: marker.top, left: marker.left, height: marker.height }}
        />
      )}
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
      {isEnd && (
        <Typography variant="h6" component="p" className="reader-end">
          The End
        </Typography>
      )}
    </article>
  )
}

/**
 * Column of reading settings beside the text.
 *
 * @param bookmark whether a bookmark exists, whether the current line can be bookmarked, and
 *     the handlers for saving, going to and removing it
 */
function ReaderSettings({
  mode,
  onToggleMode,
  canGrowText,
  canShrinkText,
  onGrowText,
  onShrinkText,
  bookmark,
}) {
  const modeLabel = mode === 'light' ? 'Dark mode' : 'Light mode'
  return (
    <Box role="toolbar" aria-label="Reading settings" aria-orientation="vertical" className="reader-settings">
      <Tooltip title={modeLabel} placement="left">
        <IconButton aria-label={modeLabel} onClick={onToggleMode}>
          {mode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
        </IconButton>
      </Tooltip>
      <Tooltip title="Larger text" placement="left">
        <span>
          <IconButton aria-label="Larger text" onClick={onGrowText} disabled={!canGrowText}>
            <TextIncreaseIcon />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Smaller text" placement="left">
        <span>
          <IconButton aria-label="Smaller text" onClick={onShrinkText} disabled={!canShrinkText}>
            <TextDecreaseIcon />
          </IconButton>
        </span>
      </Tooltip>
      <BookmarkMenu {...bookmark} />
    </Box>
  )
}

/** Bookmark button and its menu. The icon is filled while the story has a bookmark. */
function BookmarkMenu({ exists, canSave, onSave, onGoTo, onRemove }) {
  const [anchor, setAnchor] = useState(null)
  const choose = (action) => () => {
    setAnchor(null)
    action()
  }
  return (
    <>
      <Tooltip title="Bookmark" placement="left">
        <IconButton
          aria-label="Bookmark"
          aria-haspopup="menu"
          aria-controls={anchor ? 'reader-bookmark-menu' : undefined}
          aria-expanded={anchor ? 'true' : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          {exists ? <BookmarkIcon /> : <BookmarkBorderIcon />}
        </IconButton>
      </Tooltip>
      <Menu
        id="reader-bookmark-menu"
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'center', horizontal: 'left' }}
        transformOrigin={{ vertical: 'center', horizontal: 'right' }}
      >
        <MenuItem onClick={choose(onSave)} disabled={!canSave}>
          {exists ? 'Move bookmark to this line' : 'Bookmark this line'}
        </MenuItem>
        <MenuItem onClick={choose(onGoTo)} disabled={!exists}>
          Go to bookmark
        </MenuItem>
        <MenuItem onClick={choose(onRemove)} disabled={!exists}>
          Remove bookmark
        </MenuItem>
      </Menu>
    </>
  )
}

/**
 * Slim bar like the app's top bar, with the story title and a way home. It is folded away until
 * the pointer is over the space above the text or one of its buttons has keyboard focus. Then it
 * slides down and pushes the text down with it.
 *
 * @param showUserMenu whether to show the account menu, which needs a logged-in user
 */
function ReaderBar({ title, showUserMenu = false, onHelp }) {
  return (
    <Box className="reader-top">
      <Box className="reader-bar-slot">
        <Box className="reader-bar-clip">
          <Box
            component="header"
            className="reader-bar"
            sx={{ bgcolor: 'background.paper', borderColor: 'divider' }}
          >
            <Box className="reader-bar-text">
              <Box
                component="img"
                src={logo}
                alt="ForkLore logo"
                className="reader-bar-logo"
                sx={{ filter: (theme) => (theme.palette.mode === 'dark' ? 'invert(1)' : 'none') }}
              />
              <Typography variant="subtitle1" component="p" noWrap className="reader-bar-title">
                {title}
              </Typography>
            </Box>
            <Box className="reader-bar-actions">
              <HelpButton onClick={onHelp} />
              <Button
                component={RouterLink}
                to="/"
                size="small"
                color="inherit"
                startIcon={<HomeOutlinedIcon />}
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
