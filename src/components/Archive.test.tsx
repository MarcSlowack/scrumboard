import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { maakTaak, stubFetch } from '../test/fetch'
import { Archive } from './Archive'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Archive', () => {
  it('toont gearchiveerde taken met een vuilbakje en zonder editknop', async () => {
    const fetchMock = stubFetch(() =>
      Response.json([maakTaak({ id: 1, status: 'archive', omschrijving: 'Klaar' })]),
    )
    render(<Archive />)
    expect(await screen.findByText('Taak 1')).toBeInTheDocument()
    expect(screen.getByText('Klaar')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete task: Taak 1' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/taken?status=archive', { redirect: 'manual' })
  })

  it('meldt dat het archief leeg is', async () => {
    stubFetch(() => Response.json([]))
    render(<Archive />)
    expect(await screen.findByText(/^The archive is empty\./)).toBeInTheDocument()
  })

  it('toont een fout als de server niet bereikbaar is', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('netwerk')
      }),
    )
    render(<Archive />)
    expect(await screen.findByRole('alert')).toHaveTextContent('The server is not reachable.')
  })

  it('verwijdert een taak meteen, zonder bevestiging', async () => {
    let taken = [maakTaak({ id: 1, status: 'archive', titel: 'Oud werk' })]
    const fetchMock = stubFetch((_url, init) => {
      if (init?.method === 'DELETE') {
        taken = []
        return new Response(null, { status: 204 })
      }
      return Response.json(taken)
    })
    const confirmMock = vi.fn(() => false)
    vi.stubGlobal('confirm', confirmMock)
    const user = userEvent.setup()
    render(<Archive />)
    await user.click(await screen.findByRole('button', { name: 'Delete task: Oud werk' }))
    expect(confirmMock).not.toHaveBeenCalled()
    expect(await screen.findByText(/^The archive is empty\./)).toBeInTheDocument()
    expect(fetchMock.mock.calls.find(([, i]) => i?.method === 'DELETE')?.[0]).toBe('/api/taken/1')
  })

  it('houdt de taak en toont een fout als verwijderen mislukt', async () => {
    stubFetch((_url, init) =>
      init?.method === 'DELETE'
        ? Response.json({ fout: 'The database is not reachable.' }, { status: 503 })
        : Response.json([maakTaak({ id: 1, status: 'archive' })]),
    )
    const user = userEvent.setup()
    render(<Archive />)
    await user.click(await screen.findByRole('button', { name: 'Delete task: Taak 1' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is not reachable.')
    expect(screen.getByText('Taak 1')).toBeInTheDocument()
  })

  it('opent de popup met het toetsenbord', async () => {
    stubFetch(() => Response.json([maakTaak({ id: 1, status: 'archive' })]))
    const user = userEvent.setup()
    render(<Archive />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    kaart.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Edit task' })).toBeInTheDocument()
  })

  it('bewerkt een taak via de popup zonder status of positie te sturen', async () => {
    const fetchMock = stubFetch((_url, init) =>
      init?.method === 'PATCH'
        ? Response.json(maakTaak({ id: 1, status: 'archive', titel: 'Nieuw' }))
        : Response.json([maakTaak({ id: 1, status: 'archive', omschrijving: 'Uitleg' })]),
    )
    const user = userEvent.setup()
    render(<Archive />)
    await user.click(await screen.findByText('Taak 1'))
    expect(screen.getByRole('dialog', { name: 'Edit task' })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Taak 1')
    expect(screen.getByLabelText('Description')).toHaveValue('Uitleg')
    await user.clear(screen.getByLabelText('Title'))
    await user.type(screen.getByLabelText('Title'), 'Nieuw')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH')
    expect(patch?.[0]).toBe('/api/taken/1')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ titel: 'Nieuw', omschrijving: 'Uitleg' })
  })

  it('opent de popup niet bij een klik op het vuilbakje', async () => {
    stubFetch(() => Response.json([maakTaak({ id: 1, status: 'archive' })]))
    const user = userEvent.setup()
    render(<Archive />)
    await user.click(await screen.findByRole('button', { name: 'Delete task: Taak 1' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
