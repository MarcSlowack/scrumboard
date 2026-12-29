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

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/') || pathname === '/mcp') {
      // Eén centrale plek: /mcp en elke API-route, ook een nieuwe of onbekende, vallen hieronder.
      const geweigerd = await controleerAccess(request, env, ctx)
      if (geweigerd) return geweigerd
    }
    if (pathname === '/mcp') return mcp(request, env.DB)
    if (pathname === '/api/gezondheid') {
      if (request.method !== 'GET') return fout(405, 'Only GET is allowed.')
      return gezondheid(env)
    }
    if (pathname === '/api/taken' || pathname.startsWith('/api/taken/')) {
      return taken(request, env.DB)
    }
    if (pathname.startsWith('/api/')) return fout(404, 'Unknown route.')
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
