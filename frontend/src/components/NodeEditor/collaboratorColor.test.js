import { describe, expect, it } from 'vitest'

import { collaboratorColor } from './collaboratorColor'

describe('collaboratorColor', () => {
  it('gives the same name the same color every time', () => {
    expect(collaboratorColor('alice')).toBe(collaboratorColor('alice'))
  })

  it('returns a hex color', () => {
    expect(collaboratorColor('alice')).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('handles an empty or missing name', () => {
    expect(collaboratorColor('')).toMatch(/^#[0-9a-f]{6}$/i)
    expect(collaboratorColor()).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('does not always give every name the same color', () => {
    const colors = new Set(['alice', 'bob', 'carol', 'dave', 'erin', 'frank'].map(collaboratorColor))

    expect(colors.size).toBeGreaterThan(1)
  })
})