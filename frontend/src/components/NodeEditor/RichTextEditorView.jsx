import { Box } from '@mui/material'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCaret from '@tiptap/extension-collaboration-caret'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useMemo, useRef } from 'react'

import { collaboratorColor } from './collaboratorColor'
import EditingCollaborators from './EditingCollaborators'
import { useEditingCollaborators } from './useEditingCollaborators'
import RichTextToolbar from './RichTextToolbar'
import './NodeEditor.css'

/**
 * The editor itself, once the connection to the collaboration server exists. Shows the other
 * editors' cursors with their names, and a list of who is editing. An empty shared document is
 * filled with the saved Markdown after it has synchronized.
 *
 * @param ydoc the shared Yjs document of the chapter
 * @param provider the Hocuspocus provider connected to that document
 * @param value the saved Markdown, used only to fill an empty shared document
 * @param onChange called with the new Markdown after every edit
 * @param label accessible name of the text area
 * @param readOnly whether the editor should be read-only
 * @param username the name shown on this user's cursor
 * @param onSyncChange called with true while edits have not reached the server yet
 */
function RichTextEditorView({
  ydoc, provider, value, onChange, label, readOnly, username, onSyncChange,
}) {
  const isInitialized = useRef(false)
  const latestValue = useRef(value)
  const user = useMemo(
    () => ({ name: username, color: collaboratorColor(username) }),
    [username],
  )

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
      CollaborationCaret.configure({
        provider,
        user,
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
    onUpdate: ({ editor: updated }) => {
      if (!isInitialized.current) return

      onChange?.(updated.getMarkdown().trimEnd())
    },
  })
  const collaborators = useEditingCollaborators(provider)

  useEffect(() => {
    latestValue.current = value
  }, [value])

  // Fill an empty document with the saved Markdown once it has synchronized.
  useEffect(() => {
    if (!editor) return undefined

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
    }
  }, [editor, ydoc, provider])

  useEffect(() => {
    editor?.setEditable(!readOnly)
  }, [editor, readOnly])

  // Report whether the server has everything that was typed.
  useEffect(() => {
    if (!onSyncChange) return undefined
    const report = () => onSyncChange((provider.unsyncedChanges ?? 0) > 0)
    provider.on('unsyncedChanges', report)
    return () => {
      provider.off('unsyncedChanges', report)
      onSyncChange(false)
    }
  }, [provider, onSyncChange])

  return (
    <Box className="rich-text">
      <RichTextToolbar editor={editor}>
        <EditingCollaborators collaborators={collaborators} />
      </RichTextToolbar>
      <EditorContent editor={editor} className="rich-text-scroll" />
    </Box>
  )
}

export default RichTextEditorView