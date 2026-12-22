import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { maakTaak, stubFetch } from '../test/fetch'
import { Backlog } from './Backlog'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Backlog', () => {
  it('toont taken met de nieuwste bovenaan', async () => {
    stubFetch(() => Response.json([maakTaak({ id: 1 }), maakTaak({ id: 3 }), maakTaak({ id: 2 })]))
    render(<Backlog />)
    const items = await screen.findAllByRole('listitem')
    expect(items.map((li) => within(li).getByRole('heading').textContent)).toEqual([
      'Taak 3',
      'Taak 2',
      'Taak 1',
    ])
  })

  it('vraagt alleen taken met status backlog op', async () => {
    const fetchMock = stubFetch(() => Response.json([]))
    render(<Backlog />)
    expect(await screen.findByText(/^The backlog is empty\./)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/taken?status=backlog', undefined)
  })

  it('toont de laadstatus', () => {
    stubFetch(() => new Promise<Response>(() => {}))
    render(<Backlog />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading tasks')
  })

  it('toont een fout en probeert opnieuw', async () => {
    let eerste = true
    stubFetch(() => {
      if (eerste) {
        eerste = false
        return Response.json({ fout: 'The database is not reachable.' }, { status: 503 })
      }
      return Response.json([maakTaak({ id: 1 })])
    })
    const user = userEvent.setup()
    render(<Backlog />)
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is not reachable.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Taak 1')).toBeInTheDocument()
  })

  it('toont geen bever en geen zichtbare titel, ook niet bij een lege lijst', async () => {
    stubFetch(() => Response.json([]))
    const { container } = render(<Backlog />)
    await screen.findByText(/^The backlog is empty\./)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Backlog' })).toHaveClass(
      'alleen-schermlezer',
    )
    expect(screen.getByRole('button', { name: /New task/ })).toBeInTheDocument()
  })

  it('voegt een taak toe via de popup, sluit die en laadt de lijst opnieuw', async () => {
    const taken = [maakTaak({ id: 1 })]
    const fetchMock = stubFetch((_url, init) => {
      if (init?.method === 'POST') {
        taken.push(maakTaak({ id: 2, titel: 'Nieuw', omschrijving: 'Uitleg' }))
        return Response.json(taken[1], { status: 201 })
      }
      return Response.json(taken)
    })
    const user = userEvent.setup()
    render(<Backlog />)
    await screen.findByText('Taak 1')
    await user.click(screen.getByRole('button', { name: /New task/ }))
    expect(screen.getByRole('dialog', { name: 'New task' })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveFocus()
    await user.type(screen.getByLabelText('Title'), 'Nieuw')
    await user.type(screen.getByLabelText('Description'), 'Uitleg')
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(await screen.findByText('Uitleg')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ titel: 'Nieuw', omschrijving: 'Uitleg' })
  })

  it('sluit de popup met Cancel en met Escape', async () => {
    stubFetch(() => Response.json([]))
    const user = userEvent.setup()
    render(<Backlog />)
    await screen.findByText(/^The backlog is empty\./)
    const knop = screen.getByRole('button', { name: /New task/ })

    await user.click(knop)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(knop).toHaveFocus()

    await user.click(knop)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('eist een titel', async () => {
    const fetchMock = stubFetch(() => Response.json([]))
    const user = userEvent.setup()
    render(<Backlog />)
    await screen.findByText(/^The backlog is empty\./)
    await user.click(screen.getByRole('button', { name: /New task/ }))
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a title.')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('houdt de popup open met de ingevulde tekst bij een fout', async () => {
    stubFetch((_url, init) =>
      init?.method === 'POST'
        ? Response.json({ fout: 'The title cannot be empty.' }, { status: 400 })
        : Response.json([]),
    )
    const user = userEvent.setup()
    render(<Backlog />)
    await screen.findByText(/^The backlog is empty\./)
    await user.click(screen.getByRole('button', { name: /New task/ }))
    await user.type(screen.getByLabelText('Title'), 'Mijn titel')
    await user.type(screen.getByLabelText('Description'), 'Mijn tekst')
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The title cannot be empty.')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Mijn titel')
    expect(screen.getByLabelText('Description')).toHaveValue('Mijn tekst')
  })

  it('zet een taak naar To Do', async () => {
    let taken = [maakTaak({ id: 1 })]
    const fetchMock = stubFetch((_url, init) => {
      if (init?.method === 'PATCH') {
        taken = []
        return Response.json(maakTaak({ id: 1, status: 'toDo' }))
      }
      return Response.json(taken)
    })
    const user = userEvent.setup()
    render(<Backlog />)
    await user.click(await screen.findByRole('button', { name: 'Move to To Do: Taak 1' }))
    expect(await screen.findByText(/^The backlog is empty\./)).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(patch?.[0]).toBe('/api/taken/1/status')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'toDo' })
  })

  it('toont een fout als verplaatsen mislukt', async () => {
    stubFetch((_url, init) =>
      init?.method === 'PATCH'
        ? Response.json({ fout: 'Task not found.' }, { status: 404 })
        : Response.json([maakTaak({ id: 1 })]),
    )
    const user = userEvent.setup()
    render(<Backlog />)
    await user.click(await screen.findByRole('button', { name: 'Move to To Do: Taak 1' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Task not found.')
    expect(screen.getByText('Taak 1')).toBeInTheDocument()
  })

  it('vraagt om bevestiging met de titel en verwijdert de taak', async () => {
    let taken = [maakTaak({ id: 1, titel: 'Oud werk' })]
    const fetchMock = stubFetch((_url, init) => {
      if (init?.method === 'DELETE') {
        taken = []
        return new Response(null, { status: 204 })
      }
      return Response.json(taken)
    })
    const confirmMock = vi.fn(() => true)
    vi.stubGlobal('confirm', confirmMock)
    const user = userEvent.setup()
    render(<Backlog />)
    await user.click(await screen.findByRole('button', { name: 'Delete task: Oud werk' }))
    expect(confirmMock).toHaveBeenCalledWith(expect.stringContaining('Oud werk'))
    expect(await screen.findByText(/^The backlog is empty\./)).toBeInTheDocument()
    const del = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE')
    expect(del?.[0]).toBe('/api/taken/1')
  })

  it('verwijdert niets als de bevestiging wordt geweigerd', async () => {
    const fetchMock = stubFetch(() => Response.json([maakTaak({ id: 1 })]))
    vi.stubGlobal(
      'confirm',
      vi.fn(() => false),
    )
    const user = userEvent.setup()
    render(<Backlog />)
    await user.click(await screen.findByRole('button', { name: 'Delete task: Taak 1' }))
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
    expect(screen.getByText('Taak 1')).toBeInTheDocument()
  })

  it('houdt de taak en toont een fout als verwijderen mislukt', async () => {
    stubFetch((_url, init) =>
      init?.method === 'DELETE'
        ? Response.json({ fout: 'The database is not reachable.' }, { status: 503 })
        : Response.json([maakTaak({ id: 1 })]),
    )
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    )
    const user = userEvent.setup()
    render(<Backlog />)
    await user.click(await screen.findByRole('button', { name: 'Delete task: Taak 1' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is not reachable.')
    expect(screen.getByText('Taak 1')).toBeInTheDocument()
  })

  it('bewerkt een taak met het toetsenbord en houdt de popup open bij een fout', async () => {
    const fetchMock = stubFetch((_url, init) =>
      init?.method === 'PATCH'
        ? Response.json({ fout: 'The title cannot be empty.' }, { status: 400 })
        : Response.json([maakTaak({ id: 1, omschrijving: 'Uitleg' })]),
    )
    const user = userEvent.setup()
    render(<Backlog />)
    const knop = await screen.findByRole('button', { name: 'Edit task: Taak 1' })
    knop.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Edit task' })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Taak 1')
    await user.type(screen.getByLabelText('Title'), ' extra')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The title cannot be empty.')
    expect(screen.getByLabelText('Title')).toHaveValue('Taak 1 extra')
    expect(screen.getByLabelText('Description')).toHaveValue('Uitleg')
    expect(fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH')?.[0]).toBe('/api/taken/1')
  })

  it('eist een titel bij het bewerken', async () => {
    const fetchMock = stubFetch(() => Response.json([maakTaak({ id: 1 })]))
    const user = userEvent.setup()
    render(<Backlog />)
    await user.click(await screen.findByText('Taak 1'))
    await user.clear(screen.getByLabelText('Title'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a title.')
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(false)
  })
})
