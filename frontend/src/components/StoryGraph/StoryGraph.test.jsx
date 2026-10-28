import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import StoryGraph from './StoryGraph'
import { ADD_BUTTON_RADIUS, layoutStoryGraph } from './layoutStoryGraph'

const start = { id: 1, title: 'Arrival', content: 'The secret opening.' }
const tower = { id: 2, title: 'Tower', content: 'The secret climb.' }

function renderGraph(props = {}) {
  const onSelectNode = vi.fn()
  const onAddBranch = vi.fn()
  const { container } = render(
    <StoryGraph
      nodes={[start, tower]}
      edges={[{ id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb the stairs', displayOrder: 0 }]}
      onSelectNode={onSelectNode}
      onAddBranch={onAddBranch}
      {...props}
    />,
  )
  return { container, onSelectNode, onAddBranch }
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

  it('shows the add-branch control as a plain + button on each chapter', () => {
    renderGraph()

    const buttons = screen.getAllByRole('button', { name: 'Add branch' })
    expect(buttons).toHaveLength(2)
    for (const button of buttons) {
      expect(button).toHaveTextContent(/^\+$/)
      expect(button).toHaveClass('story-graph-add')
    }
    expect(screen.queryByText(/add branch/i)).not.toBeInTheDocument()
  })

  it('starts each arrow below the + button on the chapter it leaves', () => {
    const { container } = render(
      <StoryGraph
        nodes={[start, tower]}
        edges={[{ id: 10, fromNodeId: 1, toNodeId: 2, label: null, displayOrder: 0 }]}
        onSelectNode={vi.fn()}
        onAddBranch={vi.fn()}
      />,
    )
    const { positions, nodeWidth, nodeHeight } = layoutStoryGraph([start, tower], [
      { id: 10, fromNodeId: 1, toNodeId: 2, displayOrder: 0 },
    ])
    const from = positions.get(1)

    const path = container.querySelector('.story-graph-arrow').getAttribute('d')

    expect(path.startsWith(`M ${from.x + nodeWidth / 2} ${from.y + nodeHeight + ADD_BUTTON_RADIUS} `)).toBe(true)
  })

  it('draws the pills in a layer above the chapter cards and the arrows below them', () => {
    const { container } = renderGraph()

    const arrows = container.querySelector('.story-graph-edges')
    const pills = container.querySelector('.story-graph-labels')
    const lastCard = [...container.querySelectorAll('article')].at(-1)

    // Later in the document paints on top, so a pill is never hidden behind a card.
    expect(arrows.compareDocumentPosition(lastCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(lastCard.compareDocumentPosition(pills) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(pills.querySelector('.story-graph-label')).toBeInTheDocument()
    expect(arrows.querySelector('.story-graph-label')).not.toBeInTheDocument()
  })

  it('draws the choice text in a pill on the arrow', () => {
    const { container } = renderGraph()

    const label = container.querySelector('.story-graph-label')
    expect(label.querySelector('rect')).toBeInTheDocument()
    expect(label.querySelector('text')).toHaveTextContent('Climb the stairs')
  })

  it('cuts very long choice text and keeps the full text as a tooltip', () => {
    const longLabel = 'Follow the winding path past the old mill and over the river'
    const { container } = render(
      <StoryGraph
        nodes={[start, tower]}
        edges={[{ id: 10, fromNodeId: 1, toNodeId: 2, label: longLabel, displayOrder: 0 }]}
        onSelectNode={vi.fn()}
        onAddBranch={vi.fn()}
      />,
    )

    const label = container.querySelector('.story-graph-label')
    expect(label.querySelector('text').textContent).toMatch(/…$/)
    expect(label.querySelector('text').textContent.length).toBeLessThan(longLabel.length)
    expect(label.querySelector('title')).toHaveTextContent(longLabel)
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
