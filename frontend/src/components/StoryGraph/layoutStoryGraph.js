/** Card sizes for the full-page graph and the smaller graph that will sit beside the editor. */
const LAYOUTS = {
  full: { nodeWidth: 220, nodeHeight: 132, gapX: 56, gapY: 88 },
  compact: { nodeWidth: 200, nodeHeight: 124, gapX: 28, gapY: 64 },
}

/**
 * Places each chapter below the chapter it branches from. Siblings are left to right in
 * displayOrder. A chapter with several parents is placed under the earliest parent, and every
 * arrow is still returned so it can be drawn.
 *
 * @param nodes chapters, each with an id
 * @param edges choices, each with fromNodeId, toNodeId, displayOrder, and id
 * @param layout "full" or "compact"; an unknown value uses the full card size
 * @returns positions keyed by chapter id, plus the canvas size and the card size
 */
export function layoutStoryGraph(nodes, edges, layout = 'full') {
  const metrics = LAYOUTS[layout] ?? LAYOUTS.full
  const { nodeWidth, nodeHeight, gapX, gapY } = metrics
  const unit = nodeWidth + gapX

  // The owner is the incoming choice with the smallest displayOrder. A self-loop is ignored.
  const ownerEdge = new Map()
  for (const node of nodes) {
    const incoming = edges
      .filter((edge) => edge.toNodeId === node.id && edge.fromNodeId !== node.id)
      .sort(byDisplayOrder)
    if (incoming.length > 0) {
      ownerEdge.set(node.id, incoming[0])
    }
  }

  const childrenOf = new Map()
  for (const [childId, edge] of ownerEdge) {
    const siblings = childrenOf.get(edge.fromNodeId) ?? []
    siblings.push({ id: childId, edge })
    childrenOf.set(edge.fromNodeId, siblings)
  }
  for (const siblings of childrenOf.values()) {
    siblings.sort((a, b) => byDisplayOrder(a.edge, b.edge))
  }

  const roots = nodes.filter((node) => !ownerEdge.has(node.id))
  // A cycle has no chapter without a parent. Start from the first chapter so placement still finishes.
  if (roots.length === 0 && nodes.length > 0) {
    roots.push(nodes[0])
  }

  const positions = new Map()
  const placed = new Set()

  const childIds = (id) => (childrenOf.get(id) ?? []).map((child) => child.id)

  /** How many card-widths this chapter's subtree needs. seen stops a cycle from looping. */
  function widthOf(id, seen) {
    if (seen.has(id)) {
      return 1
    }
    const next = new Set(seen)
    next.add(id)
    const kids = childIds(id).filter((childId) => !next.has(childId))
    if (kids.length === 0) {
      return 1
    }
    return kids.reduce((sum, childId) => sum + widthOf(childId, next), 0)
  }

  /** How many rows below the top this chapter sits. */
  function depthOf(id, seen = new Set()) {
    const owner = ownerEdge.get(id)
    if (!owner || seen.has(id)) {
      return 0
    }
    seen.add(id)
    return depthOf(owner.fromNodeId, seen) + 1
  }

  /**
   * Writes this chapter's position, then places its children left to right.
   * left is the subtree's left edge.
   */
  function place(id, left, seen) {
    if (seen.has(id) || positions.has(id)) {
      return
    }
    const kids = childIds(id).filter((childId) => !seen.has(childId))
    const subtree = Math.max(1, kids.reduce((sum, childId) => sum + widthOf(childId, seen), 0))
    const span = subtree * unit - gapX
    positions.set(id, {
      x: left + (span - nodeWidth) / 2,
      y: depthOf(id) * (nodeHeight + gapY),
    })
    seen.add(id)
    let cursor = left
    for (const childId of kids) {
      const childWidth = widthOf(childId, seen)
      place(childId, cursor, seen)
      cursor += childWidth * unit
    }
  }

  let cursor = 0
  for (const root of roots) {
    place(root.id, cursor, placed)
    cursor += widthOf(root.id, new Set()) * unit
  }
  // A chapter kept out of the tree by a cycle is placed to the right of the chapters already placed.
  for (const node of nodes) {
    if (!positions.has(node.id)) {
      place(node.id, cursor, placed)
      cursor += unit
    }
  }

  let width = nodeWidth
  let height = nodeHeight
  for (const position of positions.values()) {
    width = Math.max(width, position.x + nodeWidth)
    height = Math.max(height, position.y + nodeHeight)
  }

  return { positions, width, height, nodeWidth, nodeHeight }
}

/** Earlier displayOrder first. Equal orders keep the older choice, the smaller id, on the left. */
function byDisplayOrder(a, b) {
  return (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.id - b.id
}
