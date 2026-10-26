import { describe, expect, it } from 'vitest'

import { layoutStoryGraph } from './layoutStoryGraph'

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
