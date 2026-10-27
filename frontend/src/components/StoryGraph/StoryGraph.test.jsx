import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import StoryGraph from './StoryGraph'

const start = { id: 1, title: 'Arrival', content: 'The secret opening.' }
const tower = { id: 2, title: 'Tower', content: 'The secret climb.' }

/**
 * Renders the StoryGraph component with the given props for testing purposes.
 * @param {*} props - The props to pass to the StoryGraph component.
 * @returns An object containing the mock callback functions used in the StoryGraph component.
 */
function renderGraph(props = {}) {
  const onSelectNode = vi.fn()
  const onAddBranch = vi.fn()
  const onEditNode = vi.fn()
  const onDeleteNode = vi.fn()
  const onConnectNode = vi.fn()
  render(
    <StoryGraph
      nodes={[start, tower]}
      edges={[{ id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb the stairs', displayOrder: 0 }]}
      onSelectNode={onSelectNode}
      onAddBranch={onAddBranch}
      onEditNode={onEditNode}
      onDeleteNode={onDeleteNode}
      onConnectNode={onConnectNode}
      {...props}
    />,
  )
  return { onSelectNode, onAddBranch, onEditNode, onDeleteNode, onConnectNode }
}

// Test suite for the StoryGraph component.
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

  it('offers editing and connecting for every chapter but deletion only for a leaf', () => {
    const { onEditNode, onDeleteNode, onConnectNode } = renderGraph()

    const arrivalCard = screen.getByText('Arrival').closest('article')
    const towerCard = screen.getByText('Tower').closest('article')
    fireEvent.click(screen.getByRole('button', { name: /edit chapter tower/i }))
    fireEvent.click(screen.getByRole('button', { name: /connect from tower/i }))
    fireEvent.click(screen.getByRole('button', { name: /delete chapter tower/i }))

    expect(within(arrivalCard).queryByRole('button', { name: /delete/i })).not.toBeInTheDocument()
    expect(within(towerCard).getByRole('button', { name: /delete/i })).toBeInTheDocument()
    expect(onEditNode).toHaveBeenCalledWith(2)
    expect(onConnectNode).toHaveBeenCalledWith(2)
    expect(onDeleteNode).toHaveBeenCalledWith(2)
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
