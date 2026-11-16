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

import './NodeEditor.css'

// Underline and links cannot be written in Markdown, so they are left out of the editor.
const extensions = [StarterKit.configure({ underline: false, link: false }), Markdown]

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
 */
function RichTextEditor({ storyId, nodeId, ...props }) {
  const [collab, setCollab] = useState(null)

  // The connection is created in an effect, not in useState's initializer. React StrictMode mounts,
  // cleans up and mounts again in development; an initializer would run once, so the second mount
  // would reuse a connection the cleanup had already destroyed and the editor would never sync.
  useEffect(() => {
    const ydoc = new Doc()
    const provider = new HocuspocusProvider({
      url: import.meta.env.VITE_COLLAB_URL ?? 'ws://localhost:1234',
      name: `story-${storyId}-node-${nodeId}`,
      document: ydoc,
      token: () => getAccessToken(),
      onAuthenticationFailed: () => {
        // TODO: display an access/authentication error
      },
    })
    setCollab({ ydoc, provider })

    return () => {
      setCollab(null)
      provider.destroy()
      ydoc.destroy()
    }
  }, [storyId, nodeId])

  if (!collab) {
    return null
  }
  return <CollaborativeEditor collab={collab} {...props} />
}

/** The editor itself, once the collaboration connection exists. */
function CollaborativeEditor({
  collab,
  value = '',
  onChange,
  label = 'Chapter text',
  readOnly = false,
}) {
  const isInitialized = useRef(false)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        underline: false,
        link: false,
        undoRedo: false,
      }),
      Markdown,
      Collaboration.configure({
        document: collab.ydoc,
      }),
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
    onUpdate: ({ editor }) => {
      if (!isInitialized.current) return

      onChange?.(editor.getMarkdown().trimEnd())
    },
  })

  // Initialize an empty collaborative document with the existing Markdown.
  useEffect(() => {
    if (!editor) return

    const initializeDocument = () => {
      const fragment = collab.ydoc.getXmlFragment('default')

      // Only initialize an empty document with the existing Markdown.
      if (fragment.length === 0 && value) {
        editor.commands.setContent(value, {
          contentType: 'markdown',
          emitUpdate: false,
        })
      }

      isInitialized.current = true
    }

    collab.provider.on('synced', initializeDocument)

    // Handle the case where synchronization finished before this effect.
    if (collab.provider.synced) {
      initializeDocument()
    }

    return () => {
      collab.provider.off('synced', initializeDocument)
    }
  }, [editor, collab, value])

  useEffect(() => {
    editor?.setEditable(!readOnly)
  }, [editor, readOnly])

  return (
    <Box className="rich-text">
      <Toolbar editor={editor} />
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