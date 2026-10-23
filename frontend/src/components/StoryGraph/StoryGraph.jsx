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
  const childIds = new Set(edges.map((edge) => edge.toNodeId))

  return (
    <div className={layout === 'compact' ? 'story-graph story-graph-compact' : 'story-graph'}>
      {nodes.map((node) => {
        const branches = edges.filter((edge) => edge.fromNodeId === node.id)
        const isStart = !childIds.has(node.id)
        const isSelected = node.id === selectedNodeId
        return (
          <article
            key={node.id}
            className={isSelected ? 'story-graph-node story-graph-node-selected' : 'story-graph-node'}
          >
            <button type="button" className="story-graph-node-body" onClick={() => onSelectNode(node.id)}>
              {isStart && <span className="story-graph-start">Start</span>}
              <span>{node.title}</span>
            </button>
            <ul className="story-graph-branches">
              {branches.map((edge) => (
                <li key={edge.id}>{edge.label || 'Untitled choice'}</li>
              ))}
            </ul>
            <button type="button" className="story-graph-add" onClick={() => onAddBranch(node.id)}>
              + Add branch
            </button>
          </article>
        )
      })}
    </div>
  )
}

export default StoryGraph
