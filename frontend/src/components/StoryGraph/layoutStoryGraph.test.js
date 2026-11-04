import { describe, expect, it } from 'vitest'

import {
  ADD_BUTTON_RADIUS, LABEL_HEIGHT, MAX_LABEL_CHARS, findIncomingEdges, layoutStoryEdges, layoutStoryGraph,
} from './layoutStoryGraph'

const start = { id: 1, title: 'Arrival' }
const tower = { id: 2, title: 'Tower' }
const cellar = { id: 3, title: 'Cellar' }
const lamp = { id: 4, title: 'Lamp' }

describe('layoutStoryGraph', () => {
  it('places children below their parent, left to right in display order', () => {
    const { positions } = layoutStoryGraph(
      [start, cellar, tower],
      [
        { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb the stairs', displayOrder: 0 },
        { id: 11, fromNodeId: 1, toNodeId: 3, label: 'Check the cellar', displayOrder: 1 },
      ],
    )

    expect(positions.get(1).y).toBeLessThan(positions.get(2).y)
    expect(positions.get(2).y).toBe(positions.get(3).y)
    expect(positions.get(2).x).toBeLessThan(positions.get(3).x)
  })

  it('keeps a grandchild under its own parent', () => {
    const { positions } = layoutStoryGraph(
      [start, tower, lamp],
      [
        { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 },
        { id: 12, fromNodeId: 2, toNodeId: 4, label: 'Keep climbing', displayOrder: 0 },
      ],
    )

    expect(positions.get(4).y).toBeGreaterThan(positions.get(2).y)
    expect(positions.get(4).x).toBe(positions.get(2).x)
  })

  it('uses display order rather than the order the edges were given', () => {
    const { positions } = layoutStoryGraph(
      [start, tower, cellar],
      [
        { id: 11, fromNodeId: 1, toNodeId: 3, label: 'Cellar', displayOrder: 0 },
        { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Tower', displayOrder: 1 },
      ],
    )

    expect(positions.get(3).x).toBeLessThan(positions.get(2).x)
  })

  it('places a chapter with two parents under the earlier choice', () => {
    const { positions } = layoutStoryGraph(
      [start, tower, cellar, lamp],
      [
        { id: 10, fromNodeId: 1, toNodeId: 2, displayOrder: 0 },
        { id: 11, fromNodeId: 1, toNodeId: 3, displayOrder: 1 },
        { id: 13, fromNodeId: 3, toNodeId: 4, displayOrder: 1 },
        { id: 12, fromNodeId: 2, toNodeId: 4, displayOrder: 0 },
      ],
    )

    expect(positions.get(4).x).toBe(positions.get(2).x)
    expect(positions.get(4).y).toBeGreaterThan(positions.get(2).y)
  })

  it('uses the smaller cards for the compact layout', () => {
    const full = layoutStoryGraph([start], [])
    const compact = layoutStoryGraph([start], [], 'compact')

    expect(full.nodeWidth).toBe(220)
    expect(compact.nodeWidth).toBe(200)
    expect(compact.nodeHeight).toBeLessThan(full.nodeHeight)
  })

  it('still places every chapter when the choices form a cycle', () => {
    const { positions } = layoutStoryGraph(
      [start, tower],
      [
        { id: 10, fromNodeId: 1, toNodeId: 2, displayOrder: 0 },
        { id: 11, fromNodeId: 2, toNodeId: 1, displayOrder: 0 },
      ],
    )

    expect(positions.has(1)).toBe(true)
    expect(positions.has(2)).toBe(true)
  })
})

/** Lays out and then routes the arrows, the way StoryGraph does. */
function route(nodes, edges, layout = 'compact') {
  const graph = layoutStoryGraph(nodes, edges, layout)
  const drawn = layoutStoryEdges(edges, graph.positions, graph)
  return { ...graph, drawn }
}

/** Parses the start and end points out of a path written as "M x y C x y, x y, x y". */
function endpoints(path) {
  const numbers = path.match(/-?\d+(\.\d+)?/g).map(Number)
  return { start: numbers.slice(0, 2), end: numbers.slice(-2) }
}

const pillBox = ({ label }) => ({
  left: label.x - label.width / 2,
  right: label.x + label.width / 2,
  top: label.y - label.height / 2,
  bottom: label.y + label.height / 2,
})

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/** A parent with several children, each reached by a long choice. */
function fan(count, labelLength = MAX_LABEL_CHARS) {
  const nodes = [{ id: 1, title: 'Root' }]
  const edges = []
  for (let i = 0; i < count; i += 1) {
    nodes.push({ id: 10 + i, title: `Child ${i}` })
    edges.push({
      id: 100 + i,
      fromNodeId: 1,
      toNodeId: 10 + i,
      label: `${String.fromCharCode(65 + i)}`.repeat(labelLength),
      displayOrder: i,
    })
  }
  return { nodes, edges }
}

describe('layoutStoryEdges', () => {
  it('joins the bottom of the parent to the top of a chapter below it', () => {
    const { drawn, positions, nodeWidth, nodeHeight } = route(
      [start, tower],
      [{ id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 }],
    )

    const { start: from, end: to } = endpoints(drawn[0].path)

    // The arrow starts just below the add button on the parent's bottom edge.
    expect(from).toEqual([positions.get(1).x + nodeWidth / 2, positions.get(1).y + nodeHeight + ADD_BUTTON_RADIUS])
    expect(to).toEqual([positions.get(2).x + nodeWidth / 2, positions.get(2).y])
  })

  it('runs an arrow up to the bottom of a chapter above instead of looping round', () => {
    // Chapter 4 hangs under 1, but 3, which is two rows down, also leads to it: an arrow going up.
    const { drawn, positions, nodeWidth, nodeHeight } = route(
      [start, tower, cellar, lamp],
      [
        { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 },
        { id: 11, fromNodeId: 1, toNodeId: 4, label: 'Shortcut', displayOrder: 1 },
        { id: 12, fromNodeId: 2, toNodeId: 3, label: 'Descend', displayOrder: 0 },
        { id: 13, fromNodeId: 3, toNodeId: 4, label: 'Return', displayOrder: 5 },
      ],
    )

    const back = drawn.find(({ edge }) => edge.id === 13)
    const { start: from, end: to } = endpoints(back.path)

    expect(positions.get(3).y).toBeGreaterThan(positions.get(4).y)
    // It arrives at the bottom of the chapter above, from below...
    expect(to).toEqual([positions.get(4).x + nodeWidth / 2, positions.get(4).y + nodeHeight + ADD_BUTTON_RADIUS])
    // ...and leaves the lower chapter from its side rather than its bottom, which points away.
    expect(from[1]).toBeLessThan(positions.get(3).y + nodeHeight)
  })

  it('joins the facing sides of two chapters in the same row', () => {
    // 2 and 3 are siblings. The link from 2 to 3 runs along the row, from the right of 2 to the left of 3.
    const { drawn, positions, nodeWidth, nodeHeight } = route(
      [start, tower, cellar],
      [
        { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 },
        { id: 11, fromNodeId: 1, toNodeId: 3, label: 'Check', displayOrder: 1 },
        { id: 12, fromNodeId: 2, toNodeId: 3, label: 'Cross over', displayOrder: 5 },
      ],
    )

    const across = drawn.find(({ edge }) => edge.id === 12)
    const { start: from, end: to } = endpoints(across.path)

    expect(from).toEqual([positions.get(2).x + nodeWidth, positions.get(2).y + nodeHeight / 2])
    expect(to).toEqual([positions.get(3).x, positions.get(3).y + nodeHeight / 2])
  })

  it('skips a choice whose chapter is missing and a choice back to the same chapter', () => {
    const { drawn } = route(
      [start, tower],
      [
        { id: 10, fromNodeId: 1, toNodeId: 99, label: 'Nowhere', displayOrder: 0 },
        { id: 11, fromNodeId: 2, toNodeId: 2, label: 'Loop', displayOrder: 0 },
        { id: 12, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 },
      ],
    )

    expect(drawn.map(({ edge }) => edge.id)).toEqual([12])
  })

  it('gives a blank label no pill', () => {
    const { drawn } = route(
      [start, tower],
      [{ id: 10, fromNodeId: 1, toNodeId: 2, label: '   ', displayOrder: 0 }],
    )

    expect(drawn[0].label).toBeNull()
  })

  it('cuts a long label and keeps the full text', () => {
    const long = 'Follow the winding path past the old mill and over the river'
    const { drawn } = route(
      [start, tower],
      [{ id: 10, fromNodeId: 1, toNodeId: 2, label: long, displayOrder: 0 }],
    )

    expect(drawn[0].label.text).toHaveLength(MAX_LABEL_CHARS)
    expect(drawn[0].label.text.endsWith('…')).toBe(true)
    expect(drawn[0].label.fullText).toBe(long)
  })

  it.each([2, 3, 4, 5, 6])('keeps the pills of %i sibling choices apart', (count) => {
    const { nodes, edges } = fan(count)
    const { drawn } = route(nodes, edges)

    for (let i = 0; i < drawn.length; i += 1) {
      for (let j = i + 1; j < drawn.length; j += 1) {
        expect(overlaps(pillBox(drawn[i]), pillBox(drawn[j]))).toBe(false)
      }
    }
  })

  it('keeps the pills apart in the full-size layout too', () => {
    const { nodes, edges } = fan(5)
    const { drawn } = route(nodes, edges, 'full')

    for (let i = 0; i < drawn.length; i += 1) {
      for (let j = i + 1; j < drawn.length; j += 1) {
        expect(overlaps(pillBox(drawn[i]), pillBox(drawn[j]))).toBe(false)
      }
    }
  })

  it('keeps pills off the chapter cards and the add buttons', () => {
    const { nodes, edges } = fan(4)
    const { drawn, positions, nodeWidth, nodeHeight } = route(nodes, edges)

    for (const entry of drawn) {
      for (const position of positions.values()) {
        const card = { left: position.x, right: position.x + nodeWidth, top: position.y, bottom: position.y + nodeHeight }
        const centerX = position.x + nodeWidth / 2
        const button = {
          left: centerX - ADD_BUTTON_RADIUS,
          right: centerX + ADD_BUTTON_RADIUS,
          top: card.bottom - ADD_BUTTON_RADIUS,
          bottom: card.bottom + ADD_BUTTON_RADIUS,
        }
        expect(overlaps(pillBox(entry), card)).toBe(false)
        expect(overlaps(pillBox(entry), button)).toBe(false)
      }
    }
  })

  it('keeps pills of choices from different parents apart', () => {
    // Two parents in one row, each with two long-labelled children, so four pills share one gap.
    const nodes = [start, tower, cellar, lamp, { id: 5, title: 'Attic' }, { id: 6, title: 'Well' }, { id: 7, title: 'Barn' }]
    const labelOf = (letter) => letter.repeat(MAX_LABEL_CHARS)
    const edges = [
      { id: 10, fromNodeId: 1, toNodeId: 2, label: labelOf('a'), displayOrder: 0 },
      { id: 11, fromNodeId: 1, toNodeId: 3, label: labelOf('b'), displayOrder: 1 },
      { id: 12, fromNodeId: 2, toNodeId: 4, label: labelOf('c'), displayOrder: 0 },
      { id: 13, fromNodeId: 2, toNodeId: 5, label: labelOf('d'), displayOrder: 1 },
      { id: 14, fromNodeId: 3, toNodeId: 6, label: labelOf('e'), displayOrder: 0 },
      { id: 15, fromNodeId: 3, toNodeId: 7, label: labelOf('f'), displayOrder: 1 },
    ]
    const { drawn } = route(nodes, edges)

    for (let i = 0; i < drawn.length; i += 1) {
      for (let j = i + 1; j < drawn.length; j += 1) {
        expect(overlaps(pillBox(drawn[i]), pillBox(drawn[j]))).toBe(false)
      }
    }
  })

  it('keeps every pill inside the canvas', () => {
    const { nodes, edges } = fan(3)
    const { drawn, width } = route(nodes, edges)

    for (const entry of drawn) {
      const box = pillBox(entry)
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(width)
      expect(entry.label.height).toBe(LABEL_HEIGHT)
    }
  })
})

/**
 * The seeded "The Lighthouse Keeper": 17 chapters and 23 choices with merges, a loop and links
 * between neighbours in the same row, which is where pills struggle to find room.
 */
const LIGHTHOUSE_TITLES = [
  'Arrival', 'Climb the tower', 'Explore the cellar', 'Cliff path', 'The lamp room',
  'The storm window', 'The hidden journal', 'The cold tunnel', 'The keeper answers', 'The shore',
  'A warning from the sea', 'The sea cave', 'Ending: The beacon', 'Ending: The wreck',
  'Ending: Silence', 'Ending: Smuggler gold', 'Ending: Adrift',
]
const LIGHTHOUSE_CHOICES = [
  ['Arrival', 'Climb the tower', 'Climb the stairs'],
  ['Arrival', 'Explore the cellar', 'Check the cellar'],
  ['Arrival', 'Cliff path', 'Follow the cliff path'],
  ['Climb the tower', 'The lamp room', 'Keep climbing'],
  ['Climb the tower', 'The storm window', 'Look out of the storm window'],
  ['Explore the cellar', 'The hidden journal', 'Pick the lock on the trunk'],
  ['Explore the cellar', 'The cold tunnel', 'Follow the cold draft'],
  ['Cliff path', 'The keeper answers', 'Shout for the keeper'],
  ['Cliff path', 'The shore', 'Scramble down to the shore'],
  ['The hidden journal', 'Climb the tower', 'Take the journal upstairs'],
  ['The hidden journal', 'A warning from the sea', 'Read the final entry again'],
  ['The cold tunnel', 'The sea cave', 'Follow the tunnel to the sea'],
  ['The cold tunnel', 'Explore the cellar', 'Turn back to the cellar'],
  ['The storm window', 'The lamp room', 'Run to the lamp room and signal the ship'],
  ['The storm window', 'Ending: Silence', 'Watch the ship and do nothing'],
  ['The keeper answers', 'The lamp room', 'Follow his voice up to the lamp'],
  ['A warning from the sea', 'The lamp room', 'Warn the keeper'],
  ['The shore', 'Ending: Adrift', 'Take the dinghy out'],
  ['The shore', 'The sea cave', 'Wade along the rocks to the cave'],
  ['The sea cave', 'Ending: Smuggler gold', 'Open the smugglers chest'],
  ['The sea cave', 'Ending: Adrift', 'Push off in the smugglers boat'],
  ['The lamp room', 'Ending: The beacon', 'Light the lamp together'],
  ['The lamp room', 'Ending: The wreck', 'Smash the lamp'],
]

function lighthouse() {
  const idOf = (title) => LIGHTHOUSE_TITLES.indexOf(title) + 1
  const nodes = LIGHTHOUSE_TITLES.map((title) => ({ id: idOf(title), title }))
  const countFrom = {}
  const edges = LIGHTHOUSE_CHOICES.map(([from, to, label], index) => {
    countFrom[from] = (countFrom[from] ?? -1) + 1
    return { id: index + 1, fromNodeId: idOf(from), toNodeId: idOf(to), label, displayOrder: countFrom[from] }
  })
  return { nodes, edges }
}

describe('layoutStoryEdges on a busy story', () => {
  it.each(['compact', 'full'])('keeps every pill off the cards and off the other pills (%s layout)', (layout) => {
    const { nodes, edges } = lighthouse()
    const { drawn, positions, nodeWidth, nodeHeight } = route(nodes, edges, layout)
    const labelled = drawn.filter((entry) => entry.label)

    expect(labelled).toHaveLength(edges.length)
    for (const entry of labelled) {
      for (const position of positions.values()) {
        const card = { left: position.x, right: position.x + nodeWidth, top: position.y, bottom: position.y + nodeHeight }
        expect(overlaps(pillBox(entry), card), `"${entry.label.text}" covers a card`).toBe(false)
      }
    }
    for (let i = 0; i < labelled.length; i += 1) {
      for (let j = i + 1; j < labelled.length; j += 1) {
        expect(
          overlaps(pillBox(labelled[i]), pillBox(labelled[j])),
          `"${labelled[i].label.text}" covers "${labelled[j].label.text}"`,
        ).toBe(false)
      }
    }
  })

  it('keeps every pill inside the canvas', () => {
    const { nodes, edges } = lighthouse()
    const { drawn, width, height } = route(nodes, edges)

    for (const entry of drawn) {
      const box = pillBox(entry)
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.top).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(width)
      expect(box.bottom).toBeLessThanOrEqual(height)
    }
  })
})

describe('findIncomingEdges', () => {
  it('is empty for the opening chapter', () => {
    expect(findIncomingEdges(1, [{ id: 10, fromNodeId: 1, toNodeId: 2 }])).toEqual([])
  })

  it('lists every choice leading in, smallest display order first, ignoring a loop back to itself', () => {
    const edges = [
      { id: 10, fromNodeId: 1, toNodeId: 3, displayOrder: 2 },
      { id: 11, fromNodeId: 2, toNodeId: 3, displayOrder: 0 },
      { id: 12, fromNodeId: 3, toNodeId: 3, displayOrder: 0 },
      { id: 13, fromNodeId: 4, toNodeId: 3, displayOrder: 0 },
      { id: 14, fromNodeId: 1, toNodeId: 2, displayOrder: 0 },
    ]

    expect(findIncomingEdges(3, edges).map((edge) => edge.id)).toEqual([11, 13, 10])
  })

  it('does not change the list it is given', () => {
    const edges = [
      { id: 10, fromNodeId: 1, toNodeId: 3, displayOrder: 2 },
      { id: 11, fromNodeId: 2, toNodeId: 3, displayOrder: 0 },
    ]

    findIncomingEdges(3, edges)

    expect(edges.map((edge) => edge.id)).toEqual([10, 11])
  })
})
