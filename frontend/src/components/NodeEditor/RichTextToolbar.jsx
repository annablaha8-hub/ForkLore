import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import { Box, ToggleButton } from '@mui/material'
import { useEditorState } from '@tiptap/react'

import './NodeEditor.css'

/**
 * Buttons that turn formatting on and off for the selected text.
 *
 * @param editor the TipTap editor, or null while it is being created
 * @param children shown at the right end of the toolbar, such as who else is editing
 */
function RichTextToolbar({ editor, children }) {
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
      {children && <Box className="rich-text-toolbar-end">{children}</Box>}
    </Box>
  )
}

export default RichTextToolbar