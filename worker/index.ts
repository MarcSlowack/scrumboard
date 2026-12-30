import { WorkerEntrypoint } from 'cloudflare:workers'
import { controleerAccess, type AccessEnv } from './access.ts'
import { mcp } from './mcp.ts'
import { taken } from './taken.ts'

// Cloudflare Worker: serveert de app, de API en /mcp (voor Claude). De database (D1) zit op env.DB.
export interface Env extends AccessEnv {
  ASSETS: Fetcher
  DB: D1Database
}

function fout(status: number, melding: string): Response {
  return Response.json({ fout: melding }, { status })
}

/** Controleert of de Worker de database kan bereiken. */
export async function gezondheid(env: Env): Promise<Response> {
  try {
    const rij = await env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>()
    if (rij?.ok !== 1) return fout(503, 'The database gave an unexpected response.')
    return Response.json({ ok: true, database: 'verbonden' })
  } catch (e) {
    console.error('Database niet bereikbaar', e)
    return fout(503, 'The database is not reachable.')
  }
}

/** Alle routes onder /api/. De login is dan al gecontroleerd. */
async function api(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (pathname === '/api/gezondheid') {
    if (request.method !== 'GET') return fout(405, 'Only GET is allowed.')
    return gezondheid(env)
  }
  if (pathname === '/api/taken' || pathname.startsWith('/api/taken/')) {
    return taken(request, env.DB)
  }
  return fout(404, 'Unknown route.')
}

/**
 * Toegang voor de aparte Worker `scrumboard-mcp`, via een service binding. Cloudflare geeft deze
 * ingang geen publiek adres: alleen een Worker in hetzelfde account met een binding kan hem aanroepen.
 * Daarom is er hier geen logincontrole. Die doet `scrumboard-mcp` zelf, voor elk verzoek.
 * Bewust smal: alleen taken lezen en toevoegen, niets wijzigen of verwijderen.
 */
export class McpToegang extends WorkerEntrypoint<Env> {
  async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname !== '/api/taken') return fout(404, 'Unknown route.')
    if (request.method !== 'GET' && request.method !== 'POST') {
      return fout(405, 'Only GET and POST are allowed.')
    }
    return taken(request, this.env.DB)
  }
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/') || pathname === '/mcp') {
      // Eén centrale plek: /mcp en elke API-route, ook een nieuwe of onbekende, vallen hieronder.
      const geweigerd = await controleerAccess(request, env, ctx)
      if (geweigerd) return geweigerd
    }
    // /mcp krijgt geen database, alleen de API. Die aanroep blijft binnen de Worker.
    if (pathname === '/mcp') return mcp(request, (verzoek) => api(verzoek, env))
    if (pathname.startsWith('/api/')) return api(request, env)
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
