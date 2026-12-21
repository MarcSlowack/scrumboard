import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

function stubFetch(status: number, body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(body, { status })),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('App', () => {
  it('toont de titel', () => {
    stubFetch(200, { ok: true })
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Alle taken op één plek.')
  })

  it('meldt dat de database verbonden is', async () => {
    stubFetch(200, { ok: true })
    render(<App />)
    expect(await screen.findByText('De database is verbonden.')).toBeInTheDocument()
  })

  it('meldt het als de database niet bereikbaar is', async () => {
    stubFetch(503, { fout: 'De database is niet bereikbaar.' })
    render(<App />)
    expect(await screen.findByText('De database is nog niet bereikbaar.')).toBeInTheDocument()
  })
})
