import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { maakTaak, stubFetch } from '../test/fetch'
import { LEEG_TEKSTEN } from '../lib/bord'
import { Board } from './Board'

afterEach(() => {
  vi.unstubAllGlobals()
})

const taken = () => [
  maakTaak({ id: 1, status: 'toDo', positie: 0 }),
  maakTaak({ id: 2, status: 'toDo', positie: 1 }),
  maakTaak({ id: 3, status: 'done', positie: 0 }),
  maakTaak({ id: 4, status: 'backlog', positie: 0 }),
]

const patches = (m: ReturnType<typeof stubFetch>) =>
  m.mock.calls
    .filter(([, init]) => init?.method === 'PATCH')
    .map(([url, init]) => [url, JSON.parse(String(init?.body))])

describe('Board', () => {
  it('toont vier kolommen met aantallen, zonder backlog', async () => {
    stubFetch(() => Response.json(taken()))
    render(<Board />)
    expect(await screen.findByRole('heading', { name: 'To Do (2)' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'In Progress (0)' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'On Hold (0)' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Done (1)' })).toBeInTheDocument()
    expect(screen.queryByText('Taak 4')).not.toBeInTheDocument()
  })

  it('toont in elke lege kolom een eigen tekst', async () => {
    stubFetch(() => Response.json([]))
    render(<Board />)
    for (const tekst of Object.values(LEEG_TEKSTEN)) {
      expect(await screen.findByText(tekst)).toBeInTheDocument()
    }
  })

  it('toont de laadstatus en een fout met opnieuw proberen', async () => {
    let eerste = true
    stubFetch(() => {
      if (eerste) {
        eerste = false
        return Response.json({ fout: 'De database is niet bereikbaar.' }, { status: 503 })
      }
      return Response.json(taken())
    })
    const user = userEvent.setup()
    render(<Board />)
    expect(screen.getByRole('status')).toHaveTextContent('Taken laden')
    expect(await screen.findByRole('alert')).toHaveTextContent('De database is niet bereikbaar.')
    await user.click(screen.getByRole('button', { name: 'Opnieuw proberen' }))
    expect(await screen.findByText('Taak 1')).toBeInTheDocument()
  })

  it('slaat slepen naar een andere kolom op', async () => {
    const fetchMock = stubFetch((_u, init) =>
      init?.method === 'PATCH' ? Response.json(maakTaak({ id: 1 })) : Response.json(taken()),
    )
    render(<Board />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    const kolom = screen.getByRole('region', { name: /^Done/ })
    fireEvent.dragStart(kaart)
    fireEvent.drop(kolom)
    expect(await screen.findByRole('heading', { name: 'Done (2)' })).toBeInTheDocument()
    expect(patches(fetchMock)).toHaveLength(2)
    expect(patches(fetchMock)).toContainEqual([
      '/api/taken/1/status',
      { status: 'done', positie: 1 },
    ])
    expect(patches(fetchMock)).toContainEqual([
      '/api/taken/2/status',
      { status: 'toDo', positie: 0 },
    ])
  })

  it('slaat slepen binnen een kolom op', async () => {
    const fetchMock = stubFetch((_u, init) =>
      init?.method === 'PATCH' ? Response.json(maakTaak({ id: 2 })) : Response.json(taken()),
    )
    render(<Board />)
    const eerste = (await screen.findByText('Taak 1')).closest('li')!
    const tweede = screen.getByText('Taak 2').closest('li')!
    fireEvent.dragStart(tweede)
    fireEvent.drop(eerste)
    await screen.findByRole('heading', { name: 'To Do (2)' })
    const lijst = within(screen.getByRole('region', { name: /^To Do/ })).getAllByRole('heading', {
      level: 4,
    })
    expect(lijst.map((h) => h.textContent)).toEqual(['Taak 2', 'Taak 1'])
    expect(patches(fetchMock)).toHaveLength(2)
  })

  it('wijzigt de status via het menu', async () => {
    const fetchMock = stubFetch((_u, init) =>
      init?.method === 'PATCH' ? Response.json(maakTaak({ id: 1 })) : Response.json(taken()),
    )
    const user = userEvent.setup()
    render(<Board />)
    await user.selectOptions(await screen.findByLabelText('Status van Taak 1'), 'In Progress')
    expect(await screen.findByRole('heading', { name: 'In Progress (1)' })).toBeInTheDocument()
    expect(patches(fetchMock)).toContainEqual([
      '/api/taken/1/status',
      { status: 'inProgress', positie: 0 },
    ])
  })

  it('archiveert een taak uit Done', async () => {
    let lijst = taken()
    const fetchMock = stubFetch((_u, init) => {
      if (init?.method === 'PATCH') {
        lijst = lijst.filter((t) => t.id !== 3)
        return Response.json(maakTaak({ id: 3, status: 'archive' }))
      }
      return Response.json(lijst)
    })
    const user = userEvent.setup()
    render(<Board />)
    await user.click(await screen.findByRole('button', { name: 'Archiveer: Taak 3' }))
    expect(await screen.findByRole('heading', { name: 'Done (0)' })).toBeInTheDocument()
    expect(patches(fetchMock)).toEqual([['/api/taken/3/status', { status: 'archive' }]])
  })

  it('zet een taak uit To Do terug naar de backlog', async () => {
    const fetchMock = stubFetch((_u, init) =>
      init?.method === 'PATCH' ? Response.json(maakTaak({ id: 1 })) : Response.json(taken()),
    )
    const user = userEvent.setup()
    render(<Board />)
    await user.click(await screen.findByRole('button', { name: 'Terug naar backlog: Taak 1' }))
    await screen.findByText('Taak 1')
    expect(patches(fetchMock)).toEqual([['/api/taken/1/status', { status: 'backlog' }]])
    expect(screen.queryByRole('button', { name: /Archiveer: Taak 1/ })).not.toBeInTheDocument()
  })

  it('toont een fout en herstelt het bord als opslaan mislukt', async () => {
    stubFetch((_u, init) =>
      init?.method === 'PATCH'
        ? Response.json({ fout: 'Taak niet gevonden.' }, { status: 404 })
        : Response.json(taken()),
    )
    const user = userEvent.setup()
    render(<Board />)
    await user.selectOptions(await screen.findByLabelText('Status van Taak 1'), 'Done')
    expect(await screen.findByRole('alert')).toHaveTextContent('Taak niet gevonden.')
    expect(await screen.findByRole('heading', { name: 'To Do (2)' })).toBeInTheDocument()
  })
})
