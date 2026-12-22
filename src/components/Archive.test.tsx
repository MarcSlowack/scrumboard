import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { maakTaak, stubFetch } from '../test/fetch'
import { Archive } from './Archive'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Archive', () => {
  it('toont gearchiveerde taken zonder knoppen', async () => {
    const fetchMock = stubFetch(() =>
      Response.json([maakTaak({ id: 1, status: 'archive', omschrijving: 'Klaar' })]),
    )
    render(<Archive />)
    expect(await screen.findByText('Taak 1')).toBeInTheDocument()
    expect(screen.getByText('Klaar')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/taken?status=archive', undefined)
  })

  it('meldt dat het archief leeg is', async () => {
    stubFetch(() => Response.json([]))
    render(<Archive />)
    expect(await screen.findByText(/^Het archief is leeg\./)).toBeInTheDocument()
  })

  it('toont een fout als de server niet bereikbaar is', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('netwerk')
      }),
    )
    render(<Archive />)
    expect(await screen.findByRole('alert')).toHaveTextContent('De server is niet bereikbaar.')
  })
})
