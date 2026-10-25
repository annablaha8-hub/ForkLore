const LAYOUTS = {
  full: { nodeWidth: 220, nodeHeight: 132, gapX: 56, gapY: 88 },
  compact: { nodeWidth: 200, nodeHeight: 124, gapX: 28, gapY: 64 },
}

/**
 * Places each chapter below the chapter it branches from. Siblings are left to right in
 * displayOrder. A chapter with several parents is placed under the earliest parent, and every
 * arrow is still returned so it can be drawn.
 */
export function layoutStoryGraph(nodes, edges, layout = 'full') {
  const metrics = LAYOUTS[layout] ?? LAYOUTS.full
  const { nodeWidth, nodeHeight, gapX, gapY } = metrics
  const unit = nodeWidth + gapX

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
  if (roots.length === 0 && nodes.length > 0) {
    roots.push(nodes[0])
  }

  const positions = new Map()
  const placed = new Set()

  const childIds = (id) => (childrenOf.get(id) ?? []).map((child) => child.id)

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

  function depthOf(id, seen = new Set()) {
    const owner = ownerEdge.get(id)
    if (!owner || seen.has(id)) {
      return 0
    }
    seen.add(id)
    return depthOf(owner.fromNodeId, seen) + 1
  }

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

function byDisplayOrder(a, b) {
  return (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.id - b.id
}
