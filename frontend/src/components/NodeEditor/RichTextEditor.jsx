import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import { Box, ToggleButton } from '@mui/material'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useRef, useState } from 'react'

import './NodeEditor.css'

// Underline and links cannot be written in Markdown, so they are left out of the editor.
const extensions = [StarterKit.configure({ underline: false, link: false }), Markdown]

/**
 * Rich-text box for a chapter. The text goes in and out as Markdown.
 * It reads value only when it first appears, so give it a new key to show different text.
 *
 * @param value the Markdown to start with
 * @param onChange called with the new Markdown after every edit
 * @param label accessible name of the text area
 * @param readOnly whether the editor should be read-only
 */
function RichTextEditor({ value, onChange, label = 'Chapter text', readOnly = false }) {
  // The editor owns the text once it is open, so later values from the parent are ignored.
  const [initialValue] = useState(value)
  const lastReported = useRef(initialValue.trimEnd())
  const editor = useEditor({
    extensions,
    content: initialValue,
    contentType: 'markdown',
    editable: !readOnly,
    // The editor keeps an empty paragraph after a final heading or list; it is not part of the text.
    onUpdate: ({ editor: updated }) => {
      const markdown = updated.getMarkdown().trimEnd()
      if (markdown !== lastReported.current) {
        lastReported.current = markdown
        onChange(markdown)
       }
    },
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': label,
        'aria-multiline': 'true',
        class: 'rich-text-content',
      },
    },
  })

  // The role can arrive after the editor was created, so keep editable in step with it.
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
