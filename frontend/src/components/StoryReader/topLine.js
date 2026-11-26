/*
 * Finds and restores the line of chapter text at the top of the reader's scroll area. A line is
 * stored as the block (paragraph, heading, list...) it is in and the character in that block
 * where it starts, so it survives text size and window width changes.
 */

/** The chapter's text blocks, in order. */
function textBlocks(scrollArea) {
  return Array.from(scrollArea.querySelector('.reader-text')?.children ?? [])
}

/** Screen boxes of the characters from start to end in a text node. */
function boxesOf(node, start, end) {
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, end)
  return range.getClientRects?.() ?? []
}

/**
 * Counts the characters in block before the first one whose line reaches below top. Characters
 * on one line share a bottom edge, so that character starts the first line still partly visible.
 */
function charsAbove(block, top) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let passed = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const boxes = boxesOf(node, 0, node.length)
    if (boxes.length > 0 && boxes[boxes.length - 1].bottom > top) {
      // Lines only go down through the text, so a binary search finds the first visible character.
      let low = 0
      let high = node.length - 1
      while (low < high) {
        const middle = Math.floor((low + high) / 2)
        if ((boxesOf(node, middle, middle + 1)[0]?.bottom ?? -Infinity) > top) {
          high = middle
        } else {
          low = middle + 1
        }
      }
      return passed + low
    }
    passed += node.length
  }
  return 0
}

/**
 * Returns the line at the top of the scroll area as { blockIndex, charOffset }. When the text has
 * been scrolled past entirely, returns the start of the last block.
 */
export function readTopLine(scrollArea) {
  const blocks = textBlocks(scrollArea)
  const top = scrollArea.getBoundingClientRect().top
  const index = blocks.findIndex((block) => block.getBoundingClientRect().bottom > top)
  if (index === -1) {
    return { blockIndex: Math.max(blocks.length - 1, 0), charOffset: 0 }
  }

  const block = blocks[index]
  if (block.getBoundingClientRect().top >= top) {
    return { blockIndex: index, charOffset: 0 }
  }
  return { blockIndex: index, charOffset: charsAbove(block, top) }
}

/** Screen box of the character at charOffset in block, or the block itself when none exists. */
function characterBox(block, charOffset) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let remaining = charOffset
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (remaining < node.length) {
      const box = boxesOf(node, remaining, remaining + 1)[0]
      if (box) {
        return box
      }
      break
    }
    remaining -= node.length
  }
  return block.getBoundingClientRect()
}

/** Screen position of the top of the line that starts at charOffset in block. */
function lineTop(block, charOffset) {
  return characterBox(block, charOffset).top
}

/**
 * Scrolls so the given line is at the top of the scroll area. A block or character past the end
 * of the text, as after the author shortens a chapter, goes to the nearest place that exists.
 */
export function scrollToLine(scrollArea, { blockIndex, charOffset }) {
  const blocks = textBlocks(scrollArea)
  if (blocks.length === 0) {
    return
  }
  const block = blocks[Math.min(blockIndex, blocks.length - 1)]
  const offset = blockIndex < blocks.length ? charOffset : 0
  scrollArea.scrollTop += lineTop(block, offset) - scrollArea.getBoundingClientRect().top
}

/**
 * Where to draw the bookmark mark: the character's box relative to the chapter article, or null
 * when the chapter has no text yet.
 *
 * @param scrollArea the reader's scrolling column
 * @param place { blockIndex, charOffset } of the bookmark
 */
export function lineMarkerBox(scrollArea, { blockIndex, charOffset }) {
  const article = scrollArea.querySelector('article')
  const blocks = textBlocks(scrollArea)
  if (!article || blocks.length === 0) {
    return null
  }
  const block = blocks[Math.min(blockIndex, blocks.length - 1)]
  const offset = blockIndex < blocks.length ? charOffset : 0
  const box = characterBox(block, offset)
  const origin = article.getBoundingClientRect()
  return {
    top: box.top - origin.top,
    left: box.left - origin.left,
    height: box.height || Math.max(origin.height * 0.05, 16),
  }
}
