import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import StoryPresence from './StoryPresence'
import '@testing-library/jest-dom/vitest'

describe('StoryPresence', () => {
  it('renders nothing when the collaborators list is empty', () => {
    const { container } = render(<StoryPresence collaborators={[]} />)

    expect(container.firstChild).toBeNull()
  })

  it('shows an avatar initial for each collaborator', () => {
    const collaborators = [
      {
        userId: 'user-1',
        name: 'Alice',
        color: '#ff0000',
        nodeIds: [],
      },
      {
        userId: 'user-2',
        name: 'Bob',
        color: '#0000ff',
        nodeIds: [],
      },
    ]

    render(<StoryPresence collaborators={collaborators} />)

    expect(screen.getByRole('group', {
      name: 'People in this story right now',
    })).toBeInTheDocument()

    expect(screen.getByText('A')).toBeInTheDocument()
    expect(screen.getByText('B')).toBeInTheDocument()
  })
})
