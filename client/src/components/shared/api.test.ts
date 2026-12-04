import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiUrl } from './api'

describe('apiUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('prepends the configured API URL and removes trailing slashes', () => {
    vi.stubEnv('VITE_API_URL', 'https://nerdvana-api.onrender.com/')

    expect(apiUrl('/api/products')).toBe('https://nerdvana-api.onrender.com/api/products')
  })

  it('keeps API paths relative when no API URL is configured', () => {
    vi.stubEnv('VITE_API_URL', '')

    expect(apiUrl('/api/products')).toBe('/api/products')
  })
})
