import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export const commentDecorationsKey = new PluginKey('commentDecorations')

/**
 * Builds inline decorations for comments that still have a range inside the document.
 * Decorations stay local to this editor, so they are not written into Markdown or Yjs.
 */
function decorationsFor(doc, comments) {
  const marks = []
  for (const comment of comments) {
    if (comment.fromOffset == null || comment.toOffset == null) {
      continue
    }
    const from = Math.max(1, Math.min(comment.fromOffset, doc.content.size))
    const to = Math.max(from, Math.min(comment.toOffset, doc.content.size))
    if (to <= from) {
      continue
    }
    marks.push(Decoration.inline(from, to, {
      class: 'comment-highlight',
      'data-comment-id': String(comment.id),
      title: `${comment.authorUsername}: ${comment.body}`,
    }))
  }
  return DecorationSet.create(doc, marks)
}

/**
 * TipTap extension that paints open comment ranges as highlights. Update the list with
 * setCommentDecorations so the highlights refresh without touching the shared document.
 */
export function CommentDecorations() {
  return Extension.create({
    name: 'commentDecorations',
    addStorage() {
      return { comments: [] }
    },
    addProseMirrorPlugins() {
      const extension = this
      return [
        new Plugin({
          key: commentDecorationsKey,
          state: {
            init: (_, state) => decorationsFor(state.doc, extension.storage.comments),
            apply(tr, oldDecorations, _oldState, newState) {
              if (tr.getMeta(commentDecorationsKey) || tr.docChanged) {
                return decorationsFor(newState.doc, extension.storage.comments)
              }
              return oldDecorations.map(tr.mapping, tr.doc)
            },
          },
          props: {
            decorations(state) {
              return this.getState(state)
            },
          },
        }),
      ]
    },
  })
}

/** Replaces the open comments used for highlights and repaints them. */
export function setCommentDecorations(editor, comments) {
  if (!editor) {
    return
  }
  if (editor.storage.commentDecorations) {
    editor.storage.commentDecorations.comments = comments
  }
  const { tr } = editor.state
  tr.setMeta(commentDecorationsKey, true)
  editor.view.dispatch(tr)
}
