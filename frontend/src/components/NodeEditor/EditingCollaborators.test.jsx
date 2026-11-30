import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import EditingCollaborators from './EditingCollaborators'

describe('EditingCollaborators', () => {
  it('renders nothing when nobody else is editing', () => {
    const { container } = render(<EditingCollaborators collaborators={[]} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows a chip with the name and initial of each collaborator', () => {
    render(
      <EditingCollaborators
        collaborators={[
          { clientId: 1, name: 'bob', color: '#1565c0' },
          { clientId: 2, name: 'carol', color: '#2e7d32' },
        ]}
      />,
    )

    const group = screen.getByRole('group', { name: /also editing this chapter/i })
    expect(within(group).getByText('bob')).toBeInTheDocument()
    expect(within(group).getByText('carol')).toBeInTheDocument()
    expect(within(group).getByText('B')).toBeInTheDocument()
    expect(within(group).getByText('C')).toBeInTheDocument()
  })
})