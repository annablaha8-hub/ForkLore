import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import HelpContent from './HelpContent.jsx'
import { HELP_CONTENT } from './helpContent'

/*
 * Tests for the HelpContent component. It checks that the component renders the intro and sections
 * for each page's help content, and that it includes key instructions for each page.
 */
describe('page-specific help content', () => {
  it.each([
    ['login', /username and password/i],
    ['signUp', /password confirmation/i],
    ['discover', /title or description/i],
    ['myStories', /Create story/i],
    ['myStories', /Edit Story Metadata after Creation/i],
    ['myStories', /Publish and Unpublish/i],
    ['myStories', /Understanding the Story Status and Visibility/i],
    ['myStories', /Understanding the Story Cards/i],
    ['createStory', /status is Published/i],
    ['storyEditor', /saves automatically/i],
    ['storyReader', /Use Bookmark to save your current reading position/i],
    ['settings', /Light mode or Dark mode/i],
  ])('explains key actions for %s', (page, expectedInstruction) => {
    const content = HELP_CONTENT[page]
    render(<HelpContent content={content} />)

    expect(screen.getByText(content.intro)).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 }).length).toBeGreaterThan(0)
    expect(screen.getByText(expectedInstruction)).toBeInTheDocument()
  })
})
