import { vi } from 'vitest'
import type { Taak } from '../lib/taken'

export function maakTaak(delen: Partial<Taak> & { id: number }): Taak {
  return {
    titel: `Taak ${delen.id}`,
    omschrijving: '',
    status: 'backlog',
    positie: delen.id,
    aangemaakt: '2026-12-21T10:00:00.000Z',
    bijgewerkt: '2026-12-21T10:00:00.000Z',
    ...delen,
  }
}

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>

/** Vervangt fetch door een handler; onbekende URL's geven een 404. */
export function stubFetch(handler: Handler) {
  const mock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const antwoord = await handler(String(url), init)
    return antwoord
  })
  vi.stubGlobal('fetch', mock)
  return mock
}
