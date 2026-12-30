// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Taak } from '../src/lib/taken'
import worker, { type Env } from './index'
import { mcp } from './mcp'
import { accessEnv, metLogin, zonderLogin } from './test-ctx'
import { maakTestDb } from './test-db'

let env: Env

beforeEach(() => {
  env = {
    ASSETS: { fetch: vi.fn(async () => new Response('app')) } as unknown as Fetcher,
    ...accessEnv,
    DB: maakTestDb(),
  }
})

function stuur(pad: string, body: unknown, ctx = metLogin, contentType = 'application/json') {
  const request = new Request(`https://app.test${pad}`, {
    method: 'POST',
    headers: { 'Content-Type': contentType, Accept: 'application/json, text/event-stream' },
    body: JSON.stringify(body),
  })
  return worker.fetch(request as Parameters<typeof worker.fetch>[0], env, ctx)
}

const rpc = (method: string, params: unknown = {}) => ({ jsonrpc: '2.0', id: 1, method, params })

/** Het antwoord komt als JSON of als één SSE-bericht; beide zijn geldig in Streamable HTTP. */
async function leesAntwoord<T>(res: Response): Promise<T> {
  const ruw = await res.text()
  const data = ruw.split('\n').find((regel) => regel.startsWith('data: {'))
  return (JSON.parse(data ? data.slice(6) : ruw) as { result: T }).result
}

interface ToolAntwoord {
  content: { type: string; text: string }[]
  isError?: boolean
}

async function roep(name: string, args: unknown = {}) {
  const res = await stuur('/mcp', rpc('tools/call', { name, arguments: args }))
  expect(res.status).toBe(200)
  const { content, isError } = await leesAntwoord<ToolAntwoord>(res)
  return { tekst: content[0].text, isError: isError ?? false }
}

const apiTaken = async () => {
  const request = new Request('https://app.test/api/taken')
  const res = await worker.fetch(request as Parameters<typeof worker.fetch>[0], env, metLogin)
  return (await res.json()) as Taak[]
}

describe('/mcp', () => {
  it('meldt zich aan als MCP-server', async () => {
    const res = await stuur(
      '/mcp',
      rpc('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '1' },
      }),
    )
    expect(res.status).toBe(200)
    expect(await leesAntwoord(res)).toMatchObject({ serverInfo: { name: 'scrumboard' } })
  })

  it('biedt alleen list_tasks en add_task aan', async () => {
    const res = await stuur('/mcp', rpc('tools/list'))
    const { tools } = await leesAntwoord<{ tools: { name: string }[] }>(res)
    expect(tools.map((t) => t.name).sort()).toEqual(['add_task', 'list_tasks'])
  })

  it('geeft 401 zonder login en raakt de database niet aan', async () => {
    const prepare = vi.spyOn(env.DB, 'prepare')
    const res = await stuur('/mcp', rpc('tools/call', { name: 'list_tasks' }), zonderLogin)
    expect(res.status).toBe(401)
    expect(prepare).not.toHaveBeenCalled()
  })

  it('weigert een formulier van een andere website', async () => {
    const res = await stuur(
      '/mcp',
      rpc('tools/call', { name: 'add_task', arguments: { title: 'x' } }),
      metLogin,
      'text/plain',
    )
    expect(res.status).toBe(415)
    expect(await apiTaken()).toEqual([])
  })
})

describe('via de API', () => {
  const roepMet = async (api: (request: Request) => Promise<Response>, name: string, args = {}) => {
    const request = new Request('https://app.test/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify(rpc('tools/call', { name, arguments: args })),
    })
    return leesAntwoord<ToolAntwoord>(await mcp(request, api))
  }

  it('leest taken met GET /api/taken', async () => {
    const api = vi.fn(async (_: Request) => Response.json([]))
    await roepMet(api, 'list_tasks', { status: 'toDo' })
    expect(api).toHaveBeenCalledOnce()
    const verzoek = api.mock.calls[0][0]
    expect(verzoek.method).toBe('GET')
    expect(verzoek.url).toBe('https://app.test/api/taken?status=toDo')
  })

  it('maakt een taak met POST /api/taken', async () => {
    const api = vi.fn(async (_: Request) => Response.json({ id: 1 }, { status: 201 }))
    await roepMet(api, 'add_task', { title: 'Brood' })
    expect(api).toHaveBeenCalledOnce()
    const verzoek = api.mock.calls[0][0]
    expect(verzoek.method).toBe('POST')
    expect(verzoek.url).toBe('https://app.test/api/taken')
    expect(await verzoek.json()).toEqual({ titel: 'Brood', status: 'backlog' })
  })

  it('geeft een fout van de API door', async () => {
    const api = async () => Response.json({ fout: 'Nope.' }, { status: 400 })
    expect(await roepMet(api, 'list_tasks')).toMatchObject({
      isError: true,
      content: [{ text: 'Nope.' }],
    })
  })

  it('geeft een algemene melding als het antwoord geen JSON is', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const api = async () => new Response('stuk', { status: 500 })
    expect(await roepMet(api, 'list_tasks')).toMatchObject({
      isError: true,
      content: [{ text: 'Something went wrong. Please try again.' }],
    })
  })
})

describe('add_task', () => {
  it('zet een taak met titel en omschrijving in de backlog', async () => {
    const { tekst, isError } = await roep('add_task', { title: ' Brood ', description: 'Volkoren' })
    expect(isError).toBe(false)
    expect(JSON.parse(tekst)).toMatchObject({
      id: 1,
      title: 'Brood',
      description: 'Volkoren',
      status: 'backlog',
    })
    expect(await apiTaken()).toMatchObject([{ titel: 'Brood', status: 'backlog' }])
  })

  it('kiest altijd de backlog, ook als er een andere status wordt meegestuurd', async () => {
    await roep('add_task', { title: 'x', status: 'done' })
    expect(await apiTaken()).toMatchObject([{ status: 'backlog' }])
  })

  it.each([
    ['een lege titel', { title: '  ' }, 'The title cannot be empty.'],
    ['een te lange titel', { title: 'x'.repeat(201) }, 'at most 200 characters'],
    ['een te lange omschrijving', { title: 'x', description: 'x'.repeat(5001) }, 'at most 5000'],
    ['geen titel', {}, 'title'],
  ])('weigert %s', async (_naam, args, melding) => {
    const { tekst, isError } = await roep('add_task', args)
    expect(isError).toBe(true)
    expect(tekst).toContain(melding)
    expect(await apiTaken()).toEqual([])
  })
})

describe('list_tasks', () => {
  beforeEach(async () => {
    await stuur('/api/taken', { titel: 'a' })
    await stuur('/api/taken', { titel: 'b', status: 'toDo' })
  })

  const titels = (tekst: string) => (JSON.parse(tekst) as { title: string }[]).map((t) => t.title)

  it('toont alle taken', async () => {
    expect(titels((await roep('list_tasks')).tekst)).toEqual(['a', 'b'])
  })

  it('filtert op status', async () => {
    expect(titels((await roep('list_tasks', { status: 'toDo' })).tekst)).toEqual(['b'])
    expect(titels((await roep('list_tasks', { status: 'done' })).tekst)).toEqual([])
  })

  it('weigert een onbekende status', async () => {
    expect((await roep('list_tasks', { status: 'klaar' })).isError).toBe(true)
  })

  it('toont geen details als de database faalt', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(env.DB, 'prepare').mockImplementation(() => {
      throw new Error('geheim detail')
    })
    const { tekst, isError } = await roep('list_tasks')
    expect(isError).toBe(true)
    expect(tekst).toBe('The database is not reachable. Please try again.')
  })
})
