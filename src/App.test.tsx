import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { stubFetch } from './test/fetch'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubApi(gezondheid: Response) {
  stubFetch((url) => {
    if (url === '/api/gezondheid') return gezondheid
    return Response.json([])
  })
}

describe('App', () => {
  it('toont de titel', () => {
    stubApi(Response.json({ ok: true }))
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Alle taken op één plek.')
  })

  it('meldt dat de database verbonden is', async () => {
    stubApi(Response.json({ ok: true }))
    render(<App />)
    expect(await screen.findByText('De database is verbonden.')).toBeInTheDocument()
  })

  it('meldt het als de database niet bereikbaar is', async () => {
    stubApi(Response.json({ fout: 'De database is niet bereikbaar.' }, { status: 503 }))
    render(<App />)
    expect(await screen.findByText('De database is nog niet bereikbaar.')).toBeInTheDocument()
  })

  it('wisselt tussen Backlog, Board en Archive', async () => {
    stubApi(Response.json({ ok: true }))
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByRole('button', { name: 'Backlog' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 2, name: 'Backlog' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Board' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Board' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Archive' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Archive' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Archive' })).toHaveAttribute('aria-current', 'page')
  })
})
