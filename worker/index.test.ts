// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import worker, { type Env } from './index'
import { accessEnv, metLogin } from './test-ctx'

function maakEnv(first: () => Promise<unknown>): Env {
  return {
    ASSETS: { fetch: vi.fn(async () => new Response('app')) } as unknown as Fetcher,
    ...accessEnv,
    DB: { prepare: vi.fn(() => ({ first: vi.fn(first) })) } as unknown as D1Database,
  }
}

const goed = () => maakEnv(async () => ({ ok: 1 }))
const vraag = (pad: string, method = 'GET') =>
  worker.fetch(new Request(`https://app.test${pad}`, { method }), goed(), metLogin)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('worker', () => {
  it('geeft gewone paden door aan de statische app', async () => {
    const res = await vraag('/')
    expect(await res.text()).toBe('app')
  })

  it('meldt dat de database verbonden is', async () => {
    const res = await vraag('/api/gezondheid')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, database: 'verbonden' })
  })

  it('geeft 503 als de database niet bereikbaar is', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const env = maakEnv(async () => {
      throw new Error('geen verbinding')
    })
    const res = await worker.fetch(new Request('https://app.test/api/gezondheid'), env, metLogin)
    expect(res.status).toBe(503)
  })

  it('geeft 405 voor een andere methode dan GET', async () => {
    const res = await vraag('/api/gezondheid', 'POST')
    expect(res.status).toBe(405)
  })

  it('geeft 404 voor een onbekende API-route', async () => {
    const res = await vraag('/api/bestaat-niet')
    expect(res.status).toBe(404)
  })
})
