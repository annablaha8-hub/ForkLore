const MARK_SYMBOLS = { bold: '**', italic: '*', strike: '~~', code: '`' }
// Order matters so nested marks close in the reverse order they opened.
const MARK_ORDER = ['code', 'bold', 'italic', 'strike']

const escapeText = (text) => text.replace(/([\\*_`~])/g, '\\$1')

/** Renders the text nodes of one block, with their marks. */
function inline(nodes = []) {
  return nodes.map((node) => {
    if (node.type === 'hardBreak') return '  \n'
    const marks = MARK_ORDER.filter((name) => node.marks?.some((mark) => mark.type === name))
    const isCode = marks.includes('code')
    const raw = node.text ?? ''
    // Markdown markers must hug the text, so spaces stay outside them.
    const lead = raw.match(/^\s*/)[0]
    const trail = raw.match(/\s*$/)[0]
    const core = raw.slice(lead.length, raw.length - trail.length)
    if (core === '') return raw
    let out = isCode ? core : escapeText(core)
    for (const name of marks) out = `${MARK_SYMBOLS[name]}${out}${MARK_SYMBOLS[name]}`
    return `${lead}${out}${trail}`
  }).join('')
}

/** Renders a bullet or numbered list, indenting nested lists under their item. */
function listItems(list, indent) {
  const ordered = list.type === 'orderedList'
  const start = list.attrs?.start ?? 1
  return (list.content ?? []).map((item, index) => {
    const marker = ordered ? `${start + index}. ` : '- '
    const pad = ' '.repeat(marker.length)
    const [first, ...rest] = item.content ?? []
    const lines = [`${indent}${marker}${first ? inline(first.content) : ''}`]
    for (const child of rest) {
      lines.push(['bulletList', 'orderedList'].includes(child.type)
        ? listItems(child, indent + pad)
        : `${indent}${pad}${inline(child.content)}`)
    }
    return lines.join('\n')
  }).join('\n')
}

/** Renders one top-level block. */
function block(node) {
  switch (node.type) {
    case 'paragraph': {
      // A paragraph that starts like Markdown syntax must not turn into it.
      return inline(node.content)
        .replace(/^(#{1,6} |[-+>] )/, '\\$1')
        .replace(/^(\d+)\. /, '$1\\. ')
    }
    case 'heading': return `${'#'.repeat(node.attrs?.level ?? 1)} ${inline(node.content)}`
    case 'bulletList':
    case 'orderedList': return listItems(node, '')
    case 'blockquote':
      return (node.content ?? []).map(block).join('\n\n').split('\n').map((l) => `> ${l}`).join('\n')
    case 'codeBlock':
      return `\`\`\`${node.attrs?.language ?? ''}\n${(node.content ?? []).map((n) => n.text).join('')}\n\`\`\``
    case 'horizontalRule': return '---'
    default: return inline(node.content)
  }
}

/**
 * Converts the Tiptap JSON of a chapter to Markdown, covering what the editor can produce:
 * paragraphs, headings, lists, bold, italic, strike, code, hard breaks, quotes, code blocks and
 * rules. An empty or missing document gives an empty string.
 *
 * @param json the Tiptap document, { type: 'doc', content: [...] }
 */
export function toMarkdown(json) {
  return (json?.content ?? []).map(block).join('\n\n')
}