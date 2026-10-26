import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import StoryGraph from './StoryGraph'

const start = { id: 1, title: 'Arrival', content: 'The secret opening.' }
const tower = { id: 2, title: 'Tower', content: 'The secret climb.' }

function renderGraph(props = {}) {
  const onSelectNode = vi.fn()
  const onAddBranch = vi.fn()
  render(
    <StoryGraph
      nodes={[start, tower]}
      edges={[{ id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb the stairs', displayOrder: 0 }]}
      onSelectNode={onSelectNode}
      onAddBranch={onAddBranch}
      {...props}
    />,
  )
  return { onSelectNode, onAddBranch }
}

describe('StoryGraph', () => {
  it('shows chapter titles and the choice on the arrow', () => {
    renderGraph()

    expect(screen.getByText('Arrival')).toBeInTheDocument()
    expect(screen.getByText('Tower')).toBeInTheDocument()
    expect(screen.getByText('Climb the stairs')).toBeInTheDocument()
  })

  it('marks the chapter with no incoming choice as the start', () => {
    renderGraph()

    expect(screen.getByText('Start')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /startarrival/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^tower$/i })).toBeInTheDocument()
  })

  it('does not show chapter content', () => {
    renderGraph()

    expect(screen.queryByText(/secret/i)).not.toBeInTheDocument()
  })

  it('selects a chapter and asks to branch from that chapter', () => {
    const { onSelectNode, onAddBranch } = renderGraph({ selectedNodeId: 2 })

    fireEvent.click(screen.getByRole('button', { name: /^tower$/i }))
    fireEvent.click(screen.getAllByRole('button', { name: /add branch/i })[1])

    expect(onSelectNode).toHaveBeenCalledWith(2)
    expect(onAddBranch).toHaveBeenCalledWith(2)
    expect(screen.getByRole('button', { name: /^tower$/i }).closest('article'))
      .toHaveClass('story-graph-node-selected')
  })

  it('leaves a blank choice off the arrow', () => {
    const { container } = render(
      <StoryGraph
        nodes={[start, tower]}
        edges={[{ id: 10, fromNodeId: 1, toNodeId: 2, label: '   ', displayOrder: 0 }]}
        onSelectNode={vi.fn()}
        onAddBranch={vi.fn()}
      />,
    )

    expect(container.querySelectorAll('.story-graph-label')).toHaveLength(0)
  })

  it('uses the compact class when asked', () => {
    const { container } = render(
      <StoryGraph
        nodes={[start]}
        edges={[]}
        layout="compact"
        onSelectNode={vi.fn()}
        onAddBranch={vi.fn()}
      />,
    )

    expect(container.querySelector('.story-graph')).toHaveClass('story-graph-compact')
  })
})
