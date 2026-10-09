import { afterEach, describe, expect, it, vi } from 'vitest'
import { login } from './api'

describe('login API service', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts credentials to the Spring Boot login endpoint', async () => {
    const responseBody = { id: 7, username: 'alice' }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => responseBody,
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(login({ username: 'alice', password: 'secret123' })).resolves
      .toEqual(responseBody)

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice', password: 'secret123' }),
    })
  })

  it('reports invalid credentials when the server responds with 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401 }),
    )

    await expect(login({ username: 'alice', password: 'incorrect' })).rejects
      .toThrow('Invalid username or password.')
  })
})
