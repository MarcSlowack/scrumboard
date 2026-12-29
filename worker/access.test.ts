// @vitest-environment node
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker, { type Env } from './index'
import { accessEnv, metLogin, zonderLogin } from './test-ctx'
import { maakTestDb } from './test-db'

function maakEnv(): Env {
  return {
    ASSETS: { fetch: vi.fn(async () => new Response('app')) } as unknown as Fetcher,
    ...accessEnv,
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
  ['GET', '/mcp'],
  ['POST', '/mcp'],
  ['DELETE', '/mcp'],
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

  it('geeft 401 als ctx.access van een andere app komt', async () => {
    const ctx = { ...zonderLogin, access: { aud: 'andere-app' } } as unknown as ExecutionContext
    expect((await vraag(pad, method, ctx)).status).toBe(401)
  })

  it('laat een ingelogd verzoek door naar de route', async () => {
    const res = await vraag(pad, method, metLogin)
    expect(res.status).not.toBe(401)
  })
})

// Het token dat Access in productie meestuurt. `ctx.access` ontbreekt daar.
describe('token van Access', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const { privateKey: vreemdeSleutel } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'sleutel-1', alg: 'RS256' }
  const nu = () => Math.floor(Date.now() / 1000)
  let teller = 0
  let env: Env

  // Elke test krijgt een eigen teamdomein, zodat bewaarde sleutels de tests niet beïnvloeden.
  beforeEach(() => {
    env = { ...maakEnv(), ACCESS_TEAM_DOMAIN: `https://team-${++teller}.example.invalid` }
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ keys: [jwk] })),
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function maakToken({
    iss = env.ACCESS_TEAM_DOMAIN,
    aud = 'test-aud',
    exp = nu() + 60,
    sleutel = privateKey,
  } = {}) {
    return new SignJWT({ email: 'test@example.invalid' })
      .setProtectedHeader({ alg: 'RS256', kid: 'sleutel-1' })
      .setIssuer(iss)
      .setAudience([aud])
      .setExpirationTime(exp)
      .sign(sleutel)
  }

  function vraagTaken(token: string) {
    const request = new Request('https://app.test/api/taken', {
      headers: { 'Cf-Access-Jwt-Assertion': token },
    })
    return worker.fetch(request as Parameters<typeof worker.fetch>[0], env, zonderLogin)
  }

  it('laat een geldig token door zonder ctx.access', async () => {
    const res = await vraagTaken(await maakToken())
    expect(res.status).toBe(200)
    expect(fetch).toHaveBeenCalledWith(
      `${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`,
      expect.anything(),
    )
  })

  it.each([
    ['verlopen', () => maakToken({ exp: nu() - 60 })],
    ['voor een andere app', () => maakToken({ aud: 'andere-app' })],
    ['van een andere uitgever', () => maakToken({ iss: 'https://ander.example.invalid' })],
    ['met een valse handtekening', () => maakToken({ sleutel: vreemdeSleutel })],
    ['dat geen token is', async () => 'onzin'],
  ])('weigert een token %s', async (_naam, maak) => {
    const prepare = vi.spyOn(env.DB, 'prepare')
    const res = await vraagTaken(await maak())
    expect(res.status).toBe(401)
    expect(prepare).not.toHaveBeenCalled()
  })

  it('geeft 503 en geen gegevens als de sleutels niet op te halen zijn', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetch).mockRejectedValue(new Error('geen verbinding'))
    const prepare = vi.spyOn(env.DB, 'prepare')
    expect((await vraagTaken(await maakToken())).status).toBe(503)
    expect(prepare).not.toHaveBeenCalled()
  })

  it('blijft dicht als de instellingen ontbreken', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    env = { ...env, ACCESS_AUD: '' }
    expect((await vraagTaken(await maakToken())).status).toBe(503)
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
