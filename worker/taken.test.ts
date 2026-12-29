// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import worker, { type Env } from './index'
import type { Taak } from '../src/lib/taken'
import { maakTestDb } from './test-db'
import { accessEnv, metLogin } from './test-ctx'

let env: Env

beforeEach(() => {
  env = {
    ASSETS: { fetch: vi.fn(async () => new Response('app')) } as unknown as Fetcher,
    ...accessEnv,
    DB: maakTestDb(),
  }
})

function vraag(pad: string, method = 'GET', body?: unknown) {
  const init: RequestInit = { method }
  if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body)
  return worker.fetch(
    new Request(`https://app.test${pad}`, init) as Parameters<typeof worker.fetch>[0],
    env,
    metLogin,
  )
}

const maak = async (body: unknown) =>
  (await (await vraag('/api/taken', 'POST', body)).json()) as Taak

describe('POST /api/taken', () => {
  it('maakt een taak aan met standaardstatus backlog', async () => {
    const res = await vraag('/api/taken', 'POST', { titel: ' Eerste ' })
    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({
      id: 1,
      titel: 'Eerste',
      omschrijving: '',
      status: 'backlog',
      positie: 0,
    })
  })

  it('geeft elke nieuwe taak in dezelfde status de volgende positie', async () => {
    await maak({ titel: 'a' })
    const b = await maak({ titel: 'b' })
    const andere = await maak({ titel: 'c', status: 'toDo' })
    expect(b.positie).toBe(1)
    expect(andere.positie).toBe(0)
  })

  it('geeft 400 bij een lege titel', async () => {
    const res = await vraag('/api/taken', 'POST', { titel: '  ' })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ fout: 'The title cannot be empty.' })
  })

  it('geeft 400 bij een ongeldige status', async () => {
    const res = await vraag('/api/taken', 'POST', { titel: 'x', status: 'klaar' })
    expect(res.status).toBe(400)
  })

  it('geeft 400 bij ongeldige JSON', async () => {
    const res = await vraag('/api/taken', 'POST', '{kapot')
    expect(res.status).toBe(400)
  })
})

describe('GET /api/taken', () => {
  it('geeft een lege lijst zonder taken', async () => {
    const res = await vraag('/api/taken')
    expect(await res.json()).toEqual([])
  })

  it('filtert op status', async () => {
    await maak({ titel: 'a' })
    await maak({ titel: 'b', status: 'done' })
    const res = await vraag('/api/taken?status=done')
    const lijst = (await res.json()) as { titel: string }[]
    expect(lijst.map((t) => t.titel)).toEqual(['b'])
    expect(((await (await vraag('/api/taken')).json()) as unknown[]).length).toBe(2)
  })

  it('geeft 400 bij een ongeldige statusfilter', async () => {
    expect((await vraag('/api/taken?status=nope')).status).toBe(400)
  })

  it('geeft 405 voor een andere methode', async () => {
    expect((await vraag('/api/taken', 'DELETE')).status).toBe(405)
  })
})

describe('PATCH /api/taken/:id', () => {
  it('wijzigt titel en omschrijving en laat de rest staan', async () => {
    await maak({ titel: 'oud', status: 'toDo' })
    const res = await vraag('/api/taken/1', 'PATCH', { titel: 'nieuw', omschrijving: 'tekst' })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      titel: 'nieuw',
      omschrijving: 'tekst',
      status: 'toDo',
    })
  })

  it('geeft 404 voor een onbekende taak', async () => {
    expect((await vraag('/api/taken/99', 'PATCH', { titel: 'x' })).status).toBe(404)
  })

  it('geeft 400 bij een lege titel, een status of niets om te wijzigen', async () => {
    await maak({ titel: 'a' })
    expect((await vraag('/api/taken/1', 'PATCH', { titel: '' })).status).toBe(400)
    expect((await vraag('/api/taken/1', 'PATCH', { status: 'done' })).status).toBe(400)
    expect((await vraag('/api/taken/1', 'PATCH', {})).status).toBe(400)
  })

  it('geeft 404 voor een ongeldig id', async () => {
    expect((await vraag('/api/taken/abc', 'PATCH', { titel: 'x' })).status).toBe(404)
    expect((await vraag('/api/taken/0', 'PATCH', { titel: 'x' })).status).toBe(404)
  })
})

describe('PATCH /api/taken/:id/status', () => {
  it('zet de taak onderaan de nieuwe status', async () => {
    await maak({ titel: 'a', status: 'toDo' })
    await maak({ titel: 'b' })
    const res = await vraag('/api/taken/2/status', 'PATCH', { status: 'toDo' })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ status: 'toDo', positie: 1 })
  })

  it('gebruikt een opgegeven positie', async () => {
    await maak({ titel: 'a' })
    const res = await vraag('/api/taken/1/status', 'PATCH', { status: 'archive', positie: 5 })
    expect(await res.json()).toMatchObject({ status: 'archive', positie: 5 })
  })

  it('geeft 400 bij een ongeldige status', async () => {
    await maak({ titel: 'a' })
    const res = await vraag('/api/taken/1/status', 'PATCH', { status: 'nope' })
    expect(res.status).toBe(400)
    expect((await res.json()) as { fout: string }).toHaveProperty('fout')
  })

  it('geeft 404 voor een onbekende taak', async () => {
    expect((await vraag('/api/taken/9/status', 'PATCH', { status: 'done' })).status).toBe(404)
  })

  it('geeft 405 voor een andere methode en 404 voor een onbekend subpad', async () => {
    expect((await vraag('/api/taken/1/status', 'GET')).status).toBe(405)
    expect((await vraag('/api/taken/1/iets', 'PATCH', {})).status).toBe(404)
  })
})

describe('DELETE /api/taken/:id', () => {
  it('verwijdert de taak definitief', async () => {
    await maak({ titel: 'weg' })
    const res = await vraag('/api/taken/1', 'DELETE')
    expect(res.status).toBe(204)
    expect(await (await vraag('/api/taken')).json()).toEqual([])
  })

  it('geeft 404 voor een onbekende id', async () => {
    const res = await vraag('/api/taken/99', 'DELETE')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ fout: 'Task not found.' })
  })
})

describe('databasefout', () => {
  it.each([
    ['GET', '/api/taken', undefined],
    ['POST', '/api/taken', { titel: 'x' }],
    ['PATCH', '/api/taken/1', { titel: 'x' }],
    ['PATCH', '/api/taken/1/status', { status: 'done' }],
    ['DELETE', '/api/taken/1', undefined],
  ])('geeft 503 als JSON zonder details bij %s %s', async (method, pad, body) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(env.DB, 'prepare').mockImplementation(() => {
      throw new Error('geheim detail')
    })
    const res = await vraag(pad, method, body)
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ fout: 'The database is not reachable. Please try again.' })
  })
})
