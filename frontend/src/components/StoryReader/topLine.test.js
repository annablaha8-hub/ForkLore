import { afterEach, describe, expect, it } from 'vitest'

import { lineMarkerBox, readTopLine, scrollToLine } from './topLine'

// Builds a scroll area holding an article of text blocks. tops gives each block's top on screen;
// every block is 100px tall and the scroll area's top is at 50px.
function scrollAreaWith(texts, tops) {
  const scrollArea = document.createElement('div')
  const article = document.createElement('article')
  const text = document.createElement('div')
  text.className = 'reader-text'
  texts.forEach((content, index) => {
    const block = document.createElement('p')
    block.textContent = content
    block.getBoundingClientRect = () => ({ top: tops[index], bottom: tops[index] + 100, left: 20 })
    text.append(block)
  })
  article.append(text)
  article.getBoundingClientRect = () => ({ top: 40, left: 10, height: 400 })
  scrollArea.append(article)
  scrollArea.getBoundingClientRect = () => ({ top: 50 })
  document.body.append(scrollArea)
  return scrollArea
}

describe('readTopLine', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    delete Range.prototype.getClientRects
  })

  it('finds the character where the first visible line of a cut-off block starts', () => {
    const scrollArea = scrollAreaWith(['First paragraph.', 'Second paragraph runs long.'], [-200, 20])
    // In the second block, characters 0-6 are on a line that ends above the top edge (50px) and
    // the rest are on the next line, which is still partly visible.
    const lineOf = (offset) => (offset >= 7 ? { top: 40, bottom: 70 } : { top: 20, bottom: 40 })
    Range.prototype.getClientRects = function getClientRects() {
      return this.endOffset - this.startOffset > 1
        ? [lineOf(this.startOffset), lineOf(this.endOffset - 1)]
        : [lineOf(this.startOffset)]
    }

    expect(readTopLine(scrollArea)).toEqual({ blockIndex: 1, charOffset: 7 })
  })

  it('starts at a block that begins below the top edge', () => {
    const scrollArea = scrollAreaWith(['First.', 'Second.'], [-50, 60])

    expect(readTopLine(scrollArea)).toEqual({ blockIndex: 1, charOffset: 0 })
  })

  it('uses the last block when the text has been scrolled past', () => {
    const scrollArea = scrollAreaWith(['First.', 'Second.'], [-300, -200])

    expect(readTopLine(scrollArea)).toEqual({ blockIndex: 1, charOffset: 0 })
  })
})

describe('scrollToLine', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    delete Range.prototype.getClientRects
  })

  it('scrolls the line with the bookmarked character to the top', () => {
    const scrollArea = scrollAreaWith(['First.', 'Second paragraph.'], [100, 300])
    scrollArea.scrollTop = 40
    // Characters from 7 on sit on the block's second line, 30px down.
    Range.prototype.getClientRects = function getClientRects() {
      return [{ top: 300 + (this.startOffset >= 7 ? 30 : 0) }]
    }

    scrollToLine(scrollArea, { blockIndex: 1, charOffset: 9 })

    expect(scrollArea.scrollTop).toBe(40 + 330 - 50)
  })

  it('goes to the start of the last block when the bookmark is past the end of the text', () => {
    const scrollArea = scrollAreaWith(['Only block.'], [120])
    Range.prototype.getClientRects = function getClientRects() {
      return [{ top: 120 }]
    }

    scrollToLine(scrollArea, { blockIndex: 4, charOffset: 3 })

    expect(scrollArea.scrollTop).toBe(70)
  })
})

describe('lineMarkerBox', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    delete Range.prototype.getClientRects
  })

  it('returns the bookmarked character relative to the chapter', () => {
    const scrollArea = scrollAreaWith(['First.', 'Second paragraph.'], [100, 300])
    Range.prototype.getClientRects = function getClientRects() {
      return [{ top: 330, left: 28, height: 22 }]
    }

    expect(lineMarkerBox(scrollArea, { blockIndex: 1, charOffset: 9 })).toEqual({
      top: 290,
      left: 18,
      height: 22,
    })
  })
})
