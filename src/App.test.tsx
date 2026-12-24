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
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Beaver@Work')
  })

  it('toont een knop Log out die naar Access wijst', () => {
    stubApi(Response.json({ ok: true }))
    render(<App />)
    expect(screen.getByRole('link', { name: 'Log out' })).toHaveAttribute(
      'href',
      '/cdn-cgi/access/logout',
    )
  })

  it('shows no database message', async () => {
    stubApi(Response.json({ ok: true }))
    render(<App />)
    await screen.findByText(/^The backlog is empty\./)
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

    expect(await screen.findByText(/^The backlog is empty\./)).toBeInTheDocument()
    expect(tab).not.toHaveClass('tab-doel')
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(patch?.[0]).toBe('/api/taken/1/status')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'toDo' })
  })

  it('toont een fout als slepen naar Board mislukt', async () => {
    stubFetch((_url, init) =>
      init?.method === 'PATCH'
        ? Response.json({ fout: 'Task not found.' }, { status: 404 })
        : Response.json([maakTaak({ id: 1 })]),
    )
    render(<App />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    fireEvent.dragStart(kaart)
    fireEvent.drop(screen.getByRole('button', { name: 'Board' }))
    fireEvent.dragEnd(kaart)
    expect(await screen.findByRole('alert')).toHaveTextContent('Task not found.')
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

  it('laat vanuit het bord alleen de toegelaten tab oplichten en archiveert via Archive', async () => {
    let lijst = [
      maakTaak({ id: 1, status: 'toDo', positie: 0 }),
      maakTaak({ id: 2, status: 'inProgress', positie: 0 }),
      maakTaak({ id: 3, status: 'done', positie: 0 }),
    ]
    const fetchMock = stubFetch((_url, init) => {
      if (init?.method === 'PATCH') {
        lijst = lijst.filter((t) => t.id !== 3)
        return Response.json(maakTaak({ id: 3, status: 'archive' }))
      }
      return Response.json(lijst)
    })
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Board' }))
    const tabs = ['Backlog', 'Board', 'Archive'].map((n) => screen.getByRole('button', { name: n }))

    const bezig = (await screen.findByText('Taak 2')).closest('li')!
    fireEvent.dragStart(bezig)
    expect(tabs.some((t) => t.classList.contains('tab-doel'))).toBe(false)
    fireEvent.drop(tabs[2])
    fireEvent.dragEnd(bezig)
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(false)

    const klaar = screen.getByText('Taak 3').closest('li')!
    fireEvent.dragStart(klaar)
    expect(tabs.map((t) => t.classList.contains('tab-doel'))).toEqual([false, false, true])
    fireEvent.drop(tabs[2])
    fireEvent.dragEnd(klaar)
    await vi.waitFor(() => expect(screen.queryByText('Taak 3')).not.toBeInTheDocument())
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH')
    expect(patch?.[0]).toBe('/api/taken/3/status')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'archive' })
  })

  it('zet een taak uit To Do terug naar backlog door hem op de tab Backlog te slepen', async () => {
    const fetchMock = stubFetch((_url, init) =>
      init?.method === 'PATCH'
        ? Response.json(maakTaak({ id: 1, status: 'backlog' }))
        : Response.json([maakTaak({ id: 1, status: 'toDo', positie: 0 })]),
    )
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Board' }))
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    fireEvent.dragStart(kaart)
    const tab = screen.getByRole('button', { name: 'Backlog' })
    expect(tab).toHaveClass('tab-doel')
    fireEvent.drop(tab)
    fireEvent.dragEnd(kaart)
    await vi.waitFor(() =>
      expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(true),
    )
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'backlog' })
  })

  it('verplaatst een backlogtaak met het toetsenbord naar de tab Board', async () => {
    const fetchMock = stubFetch((_url, init) =>
      init?.method === 'PATCH'
        ? Response.json(maakTaak({ id: 1, status: 'toDo' }))
        : Response.json([maakTaak({ id: 1 })]),
    )
    const user = userEvent.setup()
    render(<App />)
    ;(await screen.findByText('Taak 1')).closest('li')!.focus()
    await user.keyboard(' {ArrowRight}')
    expect(screen.getByRole('button', { name: 'Board' })).toHaveClass('tab-doel', 'tab-erboven')
    await user.keyboard(' ')
    await vi.waitFor(() =>
      expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(true),
    )
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'toDo' })
  })

  it('dimt tijdens het slepen de tabs waar loslaten niet mag', async () => {
    stubFetch(() => Response.json([maakTaak({ id: 1 })]))
    render(<App />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    const board = screen.getByRole('button', { name: 'Board' })
    const archive = screen.getByRole('button', { name: 'Archive' })
    fireEvent.dragStart(kaart)
    expect(board).toHaveClass('tab-doel')
    expect(board).not.toHaveClass('tab-gedimd')
    expect(archive).toHaveClass('tab-gedimd')
    fireEvent.dragOver(board)
    expect(board).toHaveTextContent('Drop here')
    fireEvent.dragEnd(kaart)
    expect(archive).not.toHaveClass('tab-gedimd')
  })
})
