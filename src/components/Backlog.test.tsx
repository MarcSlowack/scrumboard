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
    expect(await screen.findByText(/^De backlog is leeg\./)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/taken?status=backlog', undefined)
  })

  it('toont de laadstatus', () => {
    stubFetch(() => new Promise<Response>(() => {}))
    render(<Backlog />)
    expect(screen.getByRole('status')).toHaveTextContent('Taken laden')
  })

  it('toont een fout en probeert opnieuw', async () => {
    let eerste = true
    stubFetch(() => {
      if (eerste) {
        eerste = false
        return Response.json({ fout: 'De database is niet bereikbaar.' }, { status: 503 })
      }
      return Response.json([maakTaak({ id: 1 })])
    })
    const user = userEvent.setup()
    render(<Backlog />)
    expect(await screen.findByRole('alert')).toHaveTextContent('De database is niet bereikbaar.')
    await user.click(screen.getByRole('button', { name: 'Opnieuw proberen' }))
    expect(await screen.findByText('Taak 1')).toBeInTheDocument()
  })

  it('toont de bever ook als er taken zijn, en één knop Nieuwe taak', async () => {
    stubFetch(() => Response.json([maakTaak({ id: 1 })]))
    const { container } = render(<Backlog />)
    await screen.findByText('Taak 1')
    expect(container.querySelector('img.backlog-bever')).toHaveAttribute(
      'src',
      '/huisstijl/bever-pauze.webp',
    )
    expect(screen.getByRole('button', { name: 'Nieuwe taak' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Titel')).not.toBeInTheDocument()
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
    await user.click(screen.getByRole('button', { name: 'Nieuwe taak' }))
    expect(screen.getByRole('dialog', { name: 'Nieuwe taak' })).toBeInTheDocument()
    expect(screen.getByLabelText('Titel')).toHaveFocus()
    await user.type(screen.getByLabelText('Titel'), 'Nieuw')
    await user.type(screen.getByLabelText('Omschrijving'), 'Uitleg')
    await user.click(screen.getByRole('button', { name: 'Taak toevoegen' }))
    expect(await screen.findByText('Uitleg')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ titel: 'Nieuw', omschrijving: 'Uitleg' })
  })

  it('sluit de popup met Annuleren en met Escape', async () => {
    stubFetch(() => Response.json([]))
    const user = userEvent.setup()
    render(<Backlog />)
    await screen.findByText(/^De backlog is leeg\./)
    const knop = screen.getByRole('button', { name: 'Nieuwe taak' })

    await user.click(knop)
    await user.click(screen.getByRole('button', { name: 'Annuleren' }))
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
    await screen.findByText(/^De backlog is leeg\./)
    await user.click(screen.getByRole('button', { name: 'Nieuwe taak' }))
    await user.click(screen.getByRole('button', { name: 'Taak toevoegen' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Vul een titel in.')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('houdt de popup open met de ingevulde tekst bij een fout', async () => {
    stubFetch((_url, init) =>
      init?.method === 'POST'
        ? Response.json({ fout: 'De titel mag niet leeg zijn.' }, { status: 400 })
        : Response.json([]),
    )
    const user = userEvent.setup()
    render(<Backlog />)
    await screen.findByText(/^De backlog is leeg\./)
    await user.click(screen.getByRole('button', { name: 'Nieuwe taak' }))
    await user.type(screen.getByLabelText('Titel'), 'Mijn titel')
    await user.type(screen.getByLabelText('Omschrijving'), 'Mijn tekst')
    await user.click(screen.getByRole('button', { name: 'Taak toevoegen' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('De titel mag niet leeg zijn.')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText('Titel')).toHaveValue('Mijn titel')
    expect(screen.getByLabelText('Omschrijving')).toHaveValue('Mijn tekst')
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
    await user.click(await screen.findByRole('button', { name: 'Naar To Do: Taak 1' }))
    expect(await screen.findByText(/^De backlog is leeg\./)).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(patch?.[0]).toBe('/api/taken/1/status')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'toDo' })
  })

  it('toont een fout als verplaatsen mislukt', async () => {
    stubFetch((_url, init) =>
      init?.method === 'PATCH'
        ? Response.json({ fout: 'Taak niet gevonden.' }, { status: 404 })
        : Response.json([maakTaak({ id: 1 })]),
    )
    const user = userEvent.setup()
    render(<Backlog />)
    await user.click(await screen.findByRole('button', { name: 'Naar To Do: Taak 1' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Taak niet gevonden.')
    expect(screen.getByText('Taak 1')).toBeInTheDocument()
  })
})
