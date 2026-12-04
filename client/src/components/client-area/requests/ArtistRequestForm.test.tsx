import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ArtistRequestForm from './ArtistRequestForm'

const fetchMock = vi.fn<typeof fetch>()

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('ArtistRequestForm', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('submits the artist and album and confirms success', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(jsonResponse({ id: 'request-1' }, 201))
    render(<ArtistRequestForm />)

    await user.type(screen.getByRole('textbox', { name: /Artist/ }), 'Echo')
    await user.type(screen.getByRole('textbox', { name: /Album/ }), 'Night Drive')
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Your request is on our list.')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/requests',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ requestedArtist: 'Echo', requestedAlbum: 'Night Drive' }),
      }),
    )
    expect(screen.getByRole('textbox', { name: /Artist/ })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: /Album/ })).toHaveValue('')
  })

  it('shows validation errors returned by the API', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Enter an artist or album.' }, 400))
    render(<ArtistRequestForm />)

    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter an artist or album.')
  })
})
