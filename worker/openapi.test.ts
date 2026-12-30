// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openapi } from '../src/lib/openapi'
import worker, { type Env } from './index'
import { maakTestDb } from './test-db'
import { accessEnv, metLogin, zonderLogin } from './test-ctx'

const METHODES = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const VOORBEELD: Record<string, unknown> = {
  addTask: { titel: 'Taak' },
  updateTask: { titel: 'Anders' },
  updateTaskStatus: { status: 'toDo' },
}

let env: Env
const assets = vi.fn(async (_url: URL) => new Response('docs'))

beforeEach(() => {
  assets.mockClear()
  env = { ASSETS: { fetch: assets } as unknown as Fetcher, ...accessEnv, DB: maakTestDb() }
})

function vraag(pad: string, method = 'GET', body?: unknown, ctx = metLogin) {
  const init: RequestInit = { method, body: body === undefined ? undefined : JSON.stringify(body) }
  return worker.fetch(
    new Request(`https://app.test${pad}`, init) as Parameters<typeof worker.fetch>[0],
    env,
    ctx,
  )
}

interface Operatie {
  operationId: string
  responses: Record<string, unknown>
}

const gevallen = Object.entries(openapi.paths).flatMap(([pad, item]) =>
  METHODES.map((method) => ({
    pad,
    method,
    operatie: (item as unknown as Record<string, Operatie | undefined>)[method.toLowerCase()],
  })),
)

describe('de beschrijving komt overeen met de API', () => {
  it.each(gevallen)('$method $pad', async ({ pad, method, operatie }) => {
    await vraag('/api/taken', 'POST', { titel: 'Bestaande taak' })
    const body = operatie && VOORBEELD[operatie.operationId]
    const res = await vraag(pad.replace('{id}', '1'), method, body)
    if (!operatie) {
      expect(res.status).toBe(405)
      return
    }
    // Het geslaagde antwoord heeft de code die in de beschrijving staat.
    expect(res.ok).toBe(true)
    expect(Object.keys(operatie.responses)).toContain(String(res.status))
  })

  it('beschrijft alle velden van een taak', async () => {
    const res = await vraag('/api/taken', 'POST', { titel: 'Taak' })
    const { Taak } = openapi.components.schemas
    const velden = Object.keys((await res.json()) as object).sort()
    expect(Object.keys(Taak.properties).sort()).toEqual(velden)
    expect([...Taak.required].sort()).toEqual(velden)
  })
})

describe('de documentatiepagina', () => {
  it('geeft de beschrijving als JSON', async () => {
    const res = await vraag('/api/openapi.json')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(JSON.parse(JSON.stringify(openapi)))
  })

  it('geeft op /api/docs het statische bestand', async () => {
    const res = await vraag('/api/docs')
    expect(await res.text()).toBe('docs')
    expect(assets.mock.calls[0][0].pathname).toBe('/api-docs')
  })

  it.each(['/api/docs', '/api/openapi.json'])('%s vraagt een login', async (pad) => {
    expect((await vraag(pad, 'GET', undefined, zonderLogin)).status).toBe(401)
    expect(assets).not.toHaveBeenCalled()
  })

  it.each(['/api/docs', '/api/openapi.json'])('%s laat alleen GET toe', async (pad) => {
    expect((await vraag(pad, 'POST')).status).toBe(405)
  })
})
