// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import worker, { type Env } from './index'
import { metLogin, zonderLogin } from './test-ctx'
import { maakTestDb } from './test-db'

function maakEnv(): Env {
  return {
    ASSETS: { fetch: vi.fn(async () => new Response('app')) } as unknown as Fetcher,
    DB: maakTestDb(),
  }
}

function vraag(pad: string, method: string, ctx: ExecutionContext, env = maakEnv()) {
  const init: RequestInit = { method }
  if (method !== 'GET' && method !== 'DELETE') {
    init.body = JSON.stringify({ titel: 'x', status: 'toDo' })
  }
  return worker.fetch(
    new Request(`https://app.test${pad}`, init) as Parameters<typeof worker.fetch>[0],
    env,
    ctx,
  )
}

// Elke API-route die de Worker kent, plus een onbekende: nieuwe routes vallen onder dezelfde controle.
const routes: [string, string][] = [
  ['GET', '/api/gezondheid'],
  ['GET', '/api/taken'],
  ['POST', '/api/taken'],
  ['PATCH', '/api/taken/1'],
  ['PATCH', '/api/taken/1/status'],
  ['DELETE', '/api/taken/1'],
  ['GET', '/api/bestaat-niet'],
]

describe.each(routes)('%s %s', (method, pad) => {
  it('geeft 401 zonder login en lekt geen gegevens', async () => {
    const env = maakEnv()
    const res = await vraag(pad, method, zonderLogin, env)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ fout: 'Not signed in. Log in again to continue.' })
  })

  it('geeft 401 als ctx.access geen aud heeft', async () => {
    const ctx = { ...zonderLogin, access: {} } as unknown as ExecutionContext
    expect((await vraag(pad, method, ctx)).status).toBe(401)
  })

  it('laat een ingelogd verzoek door naar de route', async () => {
    const res = await vraag(pad, method, metLogin)
    expect(res.status).not.toBe(401)
  })
})

describe('zonder login', () => {
  it('raakt de database niet aan', async () => {
    const env = maakEnv()
    const prepare = vi.spyOn(env.DB, 'prepare')
    await vraag('/api/taken', 'GET', zonderLogin, env)
    expect(prepare).not.toHaveBeenCalled()
  })

  it('laat de statische app over aan Access aan de rand', async () => {
    const res = await vraag('/', 'GET', zonderLogin)
    expect(await res.text()).toBe('app')
  })
})
