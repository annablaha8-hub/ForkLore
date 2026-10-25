import { useId } from 'react'

import { layoutStoryGraph } from './layoutStoryGraph'
import './StoryGraph.css'

/**
 * Draws a story's chapters and the choices between them.
 * This component does not load data. The page passes chapters in and decides what a click does,
 * so the same graph can fill a page or sit beside the editor.
 *
 * onAddBranch is called with the id of the chapter the new one should branch from.
 * That id is never null: the opening chapter is created by the page, not by this button.
 */
function StoryGraph({
  nodes,
  edges,
  layout = 'full',
  selectedNodeId,
  onSelectNode,
  onAddBranch,
}) {
  const markerId = useId().replace(/:/g, '')
  const { positions, width, height, nodeWidth, nodeHeight } = layoutStoryGraph(nodes, edges, layout)
  const childIds = new Set(edges.map((edge) => edge.toNodeId))

  return (
    <div
      className={layout === 'compact' ? 'story-graph story-graph-compact' : 'story-graph'}
      style={{
        width,
        height,
        '--node-width': `${nodeWidth}px`,
        '--node-height': `${nodeHeight}px`,
      }}
    >
      <svg className="story-graph-edges" width={width} height={height}>
        <defs>
          <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" className="story-graph-arrow-head" />
          </marker>
        </defs>
        {edges.map((edge) => {
          const from = positions.get(edge.fromNodeId)
          const to = positions.get(edge.toNodeId)
          if (!from || !to || edge.fromNodeId === edge.toNodeId) {
            return null
          }
          const x1 = from.x + nodeWidth / 2
          const y1 = from.y + nodeHeight
          const x2 = to.x + nodeWidth / 2
          const y2 = to.y
          const label = edge.label?.trim()
          const mid = pointOnCurve(x1, y1, x2, y2)
          return (
            <g key={edge.id}>
              <path
                d={`M ${x1} ${y1} C ${x1} ${y1 + 36}, ${x2} ${y2 - 36}, ${x2} ${y2}`}
                className="story-graph-arrow"
                markerEnd={`url(#${markerId})`}
              />
              {label && (
                <text x={mid.x} y={mid.y} className="story-graph-label" textAnchor="middle">
                  {label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {nodes.map((node) => {
        const position = positions.get(node.id)
        if (!position) {
          return null
        }
        const isStart = !childIds.has(node.id)
        const isSelected = node.id === selectedNodeId
        return (
          <article
            key={node.id}
            className={isSelected ? 'story-graph-node story-graph-node-selected' : 'story-graph-node'}
            style={{ left: position.x, top: position.y }}
          >
            <button type="button" className="story-graph-node-body" onClick={() => onSelectNode(node.id)}>
              {isStart && <span className="story-graph-start">Start</span>}
              <span>{node.title}</span>
            </button>
            <button type="button" className="story-graph-add" onClick={() => onAddBranch(node.id)}>
              + Add branch
            </button>
          </article>
        )
      })}
    </div>
  )
}

/** Midpoint of the arrow curve, where the choice text sits. */
function pointOnCurve(x1, y1, x2, y2) {
  const c1y = y1 + 36
  const c2y = y2 - 36
  return {
    x: (x1 + x2) / 2,
    y: 0.125 * y1 + 0.375 * c1y + 0.375 * c2y + 0.125 * y2,
  }
}

export default StoryGraph
