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
        return Response.json({ fout: 'The database is not reachable.' }, { status: 503 })
      }
      return Response.json(taken())
    })
    const user = userEvent.setup()
    render(<Board />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading tasks')
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is not reachable.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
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

  it('heeft een kop voor schermlezers en geen knoppen of menu voor de status', async () => {
    stubFetch(() => Response.json(taken()))
    render(<Board />)
    await screen.findByText('Taak 1')
    expect(screen.getByRole('heading', { level: 2, name: 'Board' })).toHaveClass(
      'alleen-schermlezer',
    )
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Terug naar backlog|Archiveer/ })).toBeNull()
  })

  it('meldt het slepen met de status waarmee de taak begon', async () => {
    stubFetch(() => Response.json(taken()))
    const onSleep = vi.fn()
    render(<Board onSleep={onSleep} />)
    const kaart = (await screen.findByText('Taak 3')).closest('li')!
    fireEvent.dragStart(kaart)
    expect(onSleep).toHaveBeenLastCalledWith({ id: 3, van: 'done' })
    fireEvent.dragEnd(kaart)
    expect(onSleep).toHaveBeenLastCalledWith(null)
  })

  it('verplaatst met het toetsenbord en slaat pas op bij loslaten', async () => {
    const fetchMock = stubFetch((_u, init) =>
      init?.method === 'PATCH' ? Response.json(maakTaak({ id: 1 })) : Response.json(taken()),
    )
    const user = userEvent.setup()
    render(<Board />)
    ;(await screen.findByText('Taak 1')).closest('li')!.focus()
    await user.keyboard(' {ArrowRight}')
    expect(await screen.findByRole('heading', { name: 'In Progress (1)' })).toBeInTheDocument()
    expect(patches(fetchMock)).toHaveLength(0)
    expect(screen.getByText('Taak 1').closest('li')).toHaveFocus()
    await user.keyboard(' ')
    await vi.waitFor(() => expect(patches(fetchMock)).toHaveLength(2))
    expect(patches(fetchMock)).toContainEqual([
      '/api/taken/1/status',
      { status: 'inProgress', positie: 0 },
    ])
  })

  it('zet de taak terug bij Escape', async () => {
    const fetchMock = stubFetch(() => Response.json(taken()))
    const user = userEvent.setup()
    render(<Board />)
    ;(await screen.findByText('Taak 1')).closest('li')!.focus()
    await user.keyboard(' {ArrowRight}{Escape}')
    expect(await screen.findByRole('heading', { name: 'To Do (2)' })).toBeInTheDocument()
    expect(patches(fetchMock)).toHaveLength(0)
  })

  it('kiest met het toetsenbord de tab Backlog (To Do) en Archive (Done)', async () => {
    stubFetch(() => Response.json(taken()))
    const onToetsTab = vi.fn()
    const onNaarTab = vi.fn()
    const user = userEvent.setup()
    render(<Board onToetsTab={onToetsTab} onNaarTab={onNaarTab} />)
    ;(await screen.findByText('Taak 1')).closest('li')!.focus()
    await user.keyboard(' {ArrowLeft}')
    expect(onToetsTab).toHaveBeenLastCalledWith(true)
    await user.keyboard(' ')
    expect(onNaarTab).toHaveBeenLastCalledWith(1, 'toDo')

    screen.getByText('Taak 3').closest('li')!.focus()
    await user.keyboard(' {ArrowRight}')
    expect(onToetsTab).toHaveBeenLastCalledWith(true)
    await user.keyboard(' ')
    expect(onNaarTab).toHaveBeenLastCalledWith(3, 'done')
  })

  it('toont een fout en herstelt het bord als opslaan mislukt', async () => {
    stubFetch((_u, init) =>
      init?.method === 'PATCH'
        ? Response.json({ fout: 'Task not found.' }, { status: 404 })
        : Response.json(taken()),
    )
    render(<Board />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    fireEvent.dragStart(kaart)
    fireEvent.drop(screen.getByRole('region', { name: /^Done/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Task not found.')
    expect(await screen.findByRole('heading', { name: 'To Do (2)' })).toBeInTheDocument()
  })

  it('toont stippelranden en Drop here op de plek onder de taak tijdens het slepen', async () => {
    stubFetch(() => Response.json(taken()))
    const { container } = render(<Board />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    const bord = container.querySelector('.bord')!
    expect(bord).not.toHaveClass('sleept')
    fireEvent.dragStart(kaart)
    expect(bord).toHaveClass('sleept')
    // Een lege kolom is over de volle hoogte een doel.
    fireEvent.dragOver(screen.getByRole('region', { name: /^On Hold/ }))
    const plek = within(screen.getByRole('region', { name: /^On Hold/ })).getByText('Drop here')
    expect(plek).toHaveClass('plek')
    expect(screen.getAllByText('Drop here')).toHaveLength(1)
    fireEvent.dragEnd(kaart)
    expect(screen.queryByText('Drop here')).not.toBeInTheDocument()
    expect(bord).not.toHaveClass('sleept')
  })

  it('opent de popup Edit task bij een klik, maar niet bij slepen', async () => {
    const fetchMock = stubFetch((_u, init) =>
      init?.method === 'PATCH'
        ? Response.json(maakTaak({ id: 1, status: 'toDo', titel: 'Nieuw' }))
        : Response.json(taken()),
    )
    const user = userEvent.setup()
    render(<Board />)
    const kaart = (await screen.findByText('Taak 1')).closest('li')!
    fireEvent.dragStart(kaart)
    fireEvent.dragEnd(kaart)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument()
    await user.click(screen.getByText('Taak 1'))
    expect(screen.getByRole('dialog', { name: 'Edit task' })).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Title'))
    await user.type(screen.getByLabelText('Title'), 'Nieuw')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(patches(fetchMock)).toEqual([['/api/taken/1', { titel: 'Nieuw', omschrijving: '' }]])
  })
})
