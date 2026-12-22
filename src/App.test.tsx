import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { maakTaak, stubFetch } from './test/fetch'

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

  it('toont geen databasemelding meer', async () => {
    stubApi(Response.json({ ok: true }))
    render(<App />)
    await screen.findByText(/^De backlog is leeg\./)
    expect(screen.queryByText(/database/i)).not.toBeInTheDocument()
  })

  it('zet een taak op toDo door hem naar de tab Board te slepen', async () => {
    let taken = [maakTaak({ id: 1 })]
    const fetchMock = stubFetch((_url, init) => {
      if (init?.method === 'PATCH') {
        taken = []
        return Response.json(maakTaak({ id: 1, status: 'toDo' }))
      }
      return Response.json(taken)
    })
    render(<App />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    const tab = screen.getByRole('button', { name: 'Board' })
    expect(tab).not.toHaveClass('tab-doel')

    fireEvent.dragStart(kaart)
    expect(tab).toHaveClass('tab-doel')
    fireEvent.dragOver(tab)
    fireEvent.drop(tab)
    fireEvent.dragEnd(kaart)

    expect(await screen.findByText(/^De backlog is leeg\./)).toBeInTheDocument()
    expect(tab).not.toHaveClass('tab-doel')
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(patch?.[0]).toBe('/api/taken/1/status')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'toDo' })
  })

  it('toont een fout als slepen naar Board mislukt', async () => {
    stubFetch((_url, init) =>
      init?.method === 'PATCH'
        ? Response.json({ fout: 'Taak niet gevonden.' }, { status: 404 })
        : Response.json([maakTaak({ id: 1 })]),
    )
    render(<App />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    fireEvent.dragStart(kaart)
    fireEvent.drop(screen.getByRole('button', { name: 'Board' }))
    fireEvent.dragEnd(kaart)
    expect(await screen.findByRole('alert')).toHaveTextContent('Taak niet gevonden.')
    expect(await screen.findByText('Taak 1')).toBeInTheDocument()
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
