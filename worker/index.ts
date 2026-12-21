import { taken } from './taken.ts'

// Cloudflare Worker: serveert de app en de API. De database (D1) zit op env.DB.
export interface Env {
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
    if (rij?.ok !== 1) return fout(503, 'De database gaf een onverwacht antwoord.')
    return Response.json({ ok: true, database: 'verbonden' })
  } catch (e) {
    console.error('Database niet bereikbaar', e)
    return fout(503, 'De database is niet bereikbaar.')
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/gezondheid') {
      if (request.method !== 'GET') return fout(405, 'Alleen GET is toegestaan.')
      return gezondheid(env)
    }
    if (pathname === '/api/taken' || pathname.startsWith('/api/taken/')) {
      return taken(request, env.DB)
    }
    if (pathname.startsWith('/api/')) return fout(404, 'Onbekende route.')
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
