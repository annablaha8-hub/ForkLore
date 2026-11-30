import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'

// Same extensions as the chapter editor, so the text looks the way the author wrote it.
const extensions = [StarterKit.configure({ underline: false, link: false }), Markdown]

/**
 * Shows a chapter's Markdown as formatted, read-only text.
 * It reads markdown only when it first appears, so give it a new key for each chapter.
 *
 * @param markdown the chapter text
 */
function ChapterText({ markdown }) {
  const editor = useEditor({
    extensions,
    content: markdown,
    contentType: 'markdown',
    editable: false,
    editorProps: {
      // Tiptap marks its view as a textbox; this text is only read, so drop that role.
      attributes: { class: 'reader-text', role: 'presentation' },
    },
  })

  return <EditorContent editor={editor} />
}

export default ChapterText
