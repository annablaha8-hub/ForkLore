import { describe, expect, it } from 'vitest'
import { Doc, XmlElement, XmlText, applyUpdate, encodeStateAsUpdate } from 'yjs'

/** Sends everything one document knows to the other, as the server does between clients. */
function sync(from, to) {
  applyUpdate(to, encodeStateAsUpdate(from))
}

/** The text of the first paragraph of a document. */
function paragraphText(doc) {
  return doc.getXmlFragment('default').get(0).get(0).toString()
}

/** Two clients that both start from the same one-paragraph chapter. */
function twoClients(initial) {
  const first = new Doc()
  const paragraph = new XmlElement('paragraph')
  paragraph.insert(0, [new XmlText(initial)])
  first.getXmlFragment('default').insert(0, [paragraph])
  const second = new Doc()
  sync(first, second)
  return { first, second }
}

describe('concurrent chapter edits', () => {
  it('keeps both edits when two people type in different places at once', () => {
    const { first, second } = twoClients('Hello world')

    // Both edit while offline from each other.
    first.getXmlFragment('default').get(0).get(0).insert(11, '!')
    second.getXmlFragment('default').get(0).get(0).insert(0, 'Oh, ')
    sync(first, second)
    sync(second, first)

    expect(paragraphText(first)).toBe('Oh, Hello world!')
    expect(paragraphText(second)).toBe('Oh, Hello world!')
  })

  it('ends up identical on both sides when both type at the same spot', () => {
    const { first, second } = twoClients('Hi')

    first.getXmlFragment('default').get(0).get(0).insert(2, ' there')
    second.getXmlFragment('default').get(0).get(0).insert(2, ' you')
    sync(first, second)
    sync(second, first)

    expect(paragraphText(first)).toBe(paragraphText(second))
    expect(paragraphText(first)).toContain(' there')
    expect(paragraphText(first)).toContain(' you')
  })

  it('merges a delete and an insert without losing the insert', () => {
    const { first, second } = twoClients('abcdef')

    first.getXmlFragment('default').get(0).get(0).delete(0, 3)
    second.getXmlFragment('default').get(0).get(0).insert(6, 'XYZ')
    sync(first, second)
    sync(second, first)

    expect(paragraphText(first)).toBe('defXYZ')
    expect(paragraphText(second)).toBe('defXYZ')
  })

  it('converges regardless of the order updates arrive in', () => {
    const { first, second } = twoClients('Base')
    first.getXmlFragment('default').get(0).get(0).insert(4, ' one')
    second.getXmlFragment('default').get(0).get(0).insert(4, ' two')
    const fromFirst = encodeStateAsUpdate(first)
    const fromSecond = encodeStateAsUpdate(second)

    const third = new Doc()
    const fourth = new Doc()
    applyUpdate(third, fromFirst)
    applyUpdate(third, fromSecond)
    applyUpdate(fourth, fromSecond)
    applyUpdate(fourth, fromFirst)

    expect(paragraphText(third)).toBe(paragraphText(fourth))
  })
})