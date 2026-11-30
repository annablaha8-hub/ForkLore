import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateJSON } from '@tiptap/html/server'
import StarterKit from '@tiptap/starter-kit'
import { marked } from 'marked'
import { toMarkdown } from './toMarkdown.js'

const p = (...content) => ({ type: 'paragraph', content })
const text = (value, ...marks) => ({ type: 'text', text: value, marks: marks.map((type) => ({ type })) })
const doc = (...content) => ({ type: 'doc', content })

test('empty and missing documents give an empty string', () => {
  assert.equal(toMarkdown(doc()), '')
  assert.equal(toMarkdown(undefined), '')
})

test('paragraphs are separated by a blank line', () => {
  assert.equal(toMarkdown(doc(p(text('One')), p(text('Two')))), 'One\n\nTwo')
})

test('headings, bold and italic', () => {
  const json = doc({ type: 'heading', attrs: { level: 2 }, content: [text('Title')] },
    p(text('a '), text('bold', 'bold'), text(' and '), text('both', 'bold', 'italic')))
  assert.equal(toMarkdown(json), '## Title\n\na **bold** and ***both***')
})

test('spaces stay outside the emphasis markers', () => {
  assert.equal(toMarkdown(doc(p(text(' hi ', 'bold')))), ' **hi** ')
})

test('bullet, numbered and nested lists', () => {
  const item = (...c) => ({ type: 'listItem', content: c })
  const json = doc({
    type: 'bulletList',
    content: [item(p(text('one')), { type: 'orderedList', content: [item(p(text('inner')))] }),
      item(p(text('two')))],
  })
  assert.equal(toMarkdown(json), '- one\n  1. inner\n- two')
})

test('special characters are escaped so the text survives a round trip', () => {
  assert.equal(toMarkdown(doc(p(text('2 * 3 and _x_')))), '2 \\* 3 and \\_x\\_')
  assert.equal(toMarkdown(doc(p(text('# not a heading')))), '\\# not a heading')
  assert.equal(toMarkdown(doc(p(text('1. not a list')))), '1\\. not a list')
})

test('hard breaks, quotes, code blocks and rules', () => {
  assert.equal(toMarkdown(doc(p(text('a'), { type: 'hardBreak' }, text('b')))), 'a  \nb')
  assert.equal(toMarkdown(doc({ type: 'blockquote', content: [p(text('q'))] })), '> q')
  assert.equal(toMarkdown(doc({ type: 'codeBlock', content: [text('x = 1')] })), '```\nx = 1\n```')
  assert.equal(toMarkdown(doc({ type: 'horizontalRule' })), '---')
})

test('a chapter converted to Markdown and back keeps the same Markdown', () => {
  const extensions = [StarterKit.configure({ underline: false, link: false, undoRedo: false })]
  const original = [
    '# The Tower', '', 'You climb the **old** stairs, *slowly*.', '',
    '- a lamp', '- a key', '', '1. left', '2. right', '', '> It is cold.',
  ].join('\n')

  const once = toMarkdown(generateJSON(marked.parse(original), extensions))
  const twice = toMarkdown(generateJSON(marked.parse(once), extensions))

  assert.equal(once, original)
  assert.equal(twice, once)
})