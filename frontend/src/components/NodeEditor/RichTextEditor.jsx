import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import { Box, ToggleButton } from '@mui/material'
import Collaboration from '@tiptap/extension-collaboration'
import { HocuspocusProvider } from '@hocuspocus/provider'
import { Doc } from 'yjs'
import { getAccessToken } from '../../auth/accessToken'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useRef, useState } from 'react'

import CommentTools from './CommentTools'
import { CommentDecorations, setCommentDecorations } from './commentDecorations'
import './NodeEditor.css'

/**
 * Rich-text box for a chapter, shared live with the other people editing it.
 * The text goes in and out as Markdown. It reads value only when it first appears, so give it a
 * new key to show different text.
 *
 * @param value the Markdown to start with
 * @param onChange called with the new Markdown after every edit
 * @param label accessible name of the text area
 * @param readOnly whether the editor should be read-only
 * @param storyId the story the chapter belongs to
 * @param nodeId the chapter being edited
 * @param comments unresolved comments on this chapter
 * @param canComment whether the user may leave comments
 * @param canResolve whether the user may resolve comments
 * @param showCommentTip whether to show the one-time tip for commenters
 * @param userId the signed-in user's id
 * @param onAddComment saves a new comment
 * @param onResolveComment resolves a comment by id
 */
function RichTextEditor({
  value = '',
  onChange,
  label = 'Chapter text',
  readOnly = false,
  storyId,
  nodeId,
  comments = [],
  canComment = false,
  canResolve = false,
  showCommentTip = false,
  userId,
  onAddComment,
  onResolveComment,
}) {
  // The shared document. It is never destroyed on cleanup: React StrictMode mounts, cleans up and
  // mounts again in development, so a document destroyed by cleanup would be reused dead.
  const [ydoc] = useState(() => new Doc())
  const isInitialized = useRef(false)
  const latestValue = useRef(value)
  const editorRootRef = useRef(null)

  const editor = useEditor({
    extensions: [
      // Underline and links cannot be written in Markdown, so they are left out of the editor.
      StarterKit.configure({
        underline: false,
        link: false,
        undoRedo: false,
      }),
      Markdown,
      Collaboration.configure({
        document: ydoc,
      }),
      CommentDecorations(),
    ],
    editable: !readOnly,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': label,
        'aria-multiline': 'true',
        class: 'rich-text-content',
      },
    },
    onUpdate: ({ editor: current }) => {
      if (!isInitialized.current) return

      onChange?.(current.getMarkdown().trimEnd())
    },
  })

  useEffect(() => {
    latestValue.current = value
  }, [value])

  // Connect to the collaboration server, and fill an empty document with the saved Markdown once
  // it has synchronized. The connection is created here and destroyed by the cleanup, so each
  // mount, including StrictMode's second one, gets its own live connection.
  useEffect(() => {
    if (!editor) return undefined

    const provider = new HocuspocusProvider({
      url: import.meta.env.VITE_COLLAB_URL ?? 'ws://localhost:1234',
      name: `story-${storyId}-node-${nodeId}`,
      document: ydoc,
      token: () => getAccessToken(),
      onAuthenticationFailed: () => {
        // TODO: display an access/authentication error
      },
    })

    const initializeDocument = () => {
      const fragment = ydoc.getXmlFragment('default')

      // Only initialize an empty document with the existing Markdown.
      if (fragment.length === 0 && latestValue.current) {
        editor.commands.setContent(latestValue.current, {
          contentType: 'markdown',
          emitUpdate: false,
        })
      }

      isInitialized.current = true
    }

    provider.on('synced', initializeDocument)

    // Handle the case where synchronization finished before the listener was added.
    if (provider.synced) {
      initializeDocument()
    }

    return () => {
      provider.off('synced', initializeDocument)
      provider.destroy()
    }
  }, [editor, ydoc, storyId, nodeId])

  useEffect(() => {
    editor?.setEditable(!readOnly)
  }, [editor, readOnly])

  useEffect(() => {
    setCommentDecorations(editor, comments)
  }, [editor, comments])

  return (
    <Box className="rich-text" ref={editorRootRef}>
      <Box className="rich-text-toolbar-row">
        <Toolbar editor={editor} />
        <CommentTools
          editor={editor}
          editorRootRef={editorRootRef}
          comments={comments}
          canComment={canComment}
          canResolve={canResolve}
          showTip={showCommentTip}
          userId={userId}
          onAdd={onAddComment}
          onResolve={onResolveComment}
        />
      </Box>
      <EditorContent editor={editor} className="rich-text-scroll" />
    </Box>
  )
}

/** Buttons that turn formatting on and off for the selected text. */
function Toolbar({ editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive('bold') ?? false,
      italic: current?.isActive('italic') ?? false,
      h1: current?.isActive('heading', { level: 1 }) ?? false,
      h2: current?.isActive('heading', { level: 2 }) ?? false,
      bullets: current?.isActive('bulletList') ?? false,
      numbers: current?.isActive('orderedList') ?? false,
    }),
  })

  if (!editor) {
    return null
  }

  const groups = [
    [
      ['Bold', <FormatBoldIcon fontSize="small" />, active.bold, () => editor.chain().focus().toggleBold().run()],
      ['Italic', <FormatItalicIcon fontSize="small" />, active.italic, () => editor.chain().focus().toggleItalic().run()],
    ],
    [
      ['Heading 1', 'H1', active.h1, () => editor.chain().focus().toggleHeading({ level: 1 }).run()],
      ['Heading 2', 'H2', active.h2, () => editor.chain().focus().toggleHeading({ level: 2 }).run()],
    ],
    [
      ['Bulleted list', <FormatListBulletedIcon fontSize="small" />, active.bullets, () => editor.chain().focus().toggleBulletList().run()],
      ['Numbered list', <FormatListNumberedIcon fontSize="small" />, active.numbers, () => editor.chain().focus().toggleOrderedList().run()],
    ],
  ]

  return (
    <Box className="rich-text-toolbar" role="toolbar" aria-label="Text formatting">
      {groups.map((group, index) => (
        <Box key={group[0][0]} className="rich-text-group">
          {index > 0 && <span className="rich-text-divider" aria-hidden="true" />}
          {group.map(([name, icon, isActive, run]) => (
            <ToggleButton
              key={name}
              value={name}
              size="small"
              aria-label={name}
              selected={isActive}
              // Keep the text selected while the button is pressed.
              onMouseDown={(event) => event.preventDefault()}
              onClick={run}
            >
              {icon}
            </ToggleButton>
          ))}
        </Box>
      ))}
    </Box>
  )
}

export default RichTextEditor