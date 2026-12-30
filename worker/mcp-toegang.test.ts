// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { McpToegang, type Env } from './index'
import { accessEnv, zonderLogin } from './test-ctx'
import { maakTestDb } from './test-db'

let env: Env

beforeEach(() => {
  env = {
    ASSETS: { fetch: vi.fn(async () => new Response('app')) } as unknown as Fetcher,
    ...accessEnv,
    DB: maakTestDb(),
  }
})

const vraag = (pad: string, method = 'GET', body?: unknown) =>
  new McpToegang(zonderLogin, env).fetch(
    new Request(`https://scrumboard.internal${pad}`, { method, body: JSON.stringify(body) }),
  )

describe('McpToegang', () => {
  it('voegt taken toe en leest ze', async () => {
    expect((await vraag('/api/taken', 'POST', { titel: 'Brood' })).status).toBe(201)
    await vraag('/api/taken', 'POST', { titel: 'Kaas', status: 'toDo' })
    expect(await (await vraag('/api/taken')).json()).toHaveLength(2)
    expect(await (await vraag('/api/taken?status=toDo')).json()).toMatchObject([{ titel: 'Kaas' }])
  })

  it('geeft fouten van de API door', async () => {
    const res = await vraag('/api/taken', 'POST', { titel: ' ' })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ fout: 'The title cannot be empty.' })
  })

  it.each([
    ['PATCH', '/api/taken/1', 404],
    ['PATCH', '/api/taken/1/status', 404],
    ['DELETE', '/api/taken/1', 404],
    ['DELETE', '/api/taken', 405],
    ['GET', '/api/gezondheid', 404],
    ['GET', '/', 404],
  ])('weigert %s %s en laat de taken staan', async (method, pad, status) => {
    await vraag('/api/taken', 'POST', { titel: 'Brood' })
    const body = method === 'PATCH' ? { titel: 'x', status: 'done' } : undefined
    expect((await vraag(pad, method, body)).status).toBe(status)
    expect(await (await vraag('/api/taken')).json()).toMatchObject([
      { titel: 'Brood', status: 'backlog' },
    ])
  })
})
