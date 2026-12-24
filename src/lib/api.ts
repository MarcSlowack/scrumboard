import type { Status, Taak } from './taken'

/** Leest de foutmelding uit een API-antwoord `{ "fout": "..." }`. */
async function leesFout(res: Response): Promise<string> {
  const body: unknown = await res.json().catch(() => null)
  if (
    typeof body === 'object' &&
    body !== null &&
    'fout' in body &&
    typeof body.fout === 'string'
  ) {
    return body.fout
  }
  return 'Something went wrong. Please try again.'
}

export const SESSIE_VERLOPEN = 'Your session has expired. Reload the page to log in again.'

/**
 * Stuurt een verzoek en herkent een verlopen Access-sessie: de Worker geeft 401, of Access stuurt
 * door naar het inlogscherm (bij `redirect: 'manual'` een 'opaqueredirect').
 */
async function haal(url: string, init?: RequestInit): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, { ...init, redirect: 'manual' })
  } catch {
    throw new Error('The server is not reachable. Check your connection.')
  }
  if (res.status === 401 || res.type === 'opaqueredirect') throw new Error(SESSIE_VERLOPEN)
  return res
}

async function verstuur<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await haal(url, init)
  if (!res.ok) throw new Error(await leesFout(res))
  return (await res.json()) as T
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** Nieuwste taak eerst. */
export function nieuwsteEerst(taken: Taak[]): Taak[] {
  return [...taken].sort((a, b) => b.id - a.id)
}

export function haalTaken(status: Status): Promise<Taak[]> {
  return verstuur<Taak[]>(`/api/taken?status=${encodeURIComponent(status)}`)
}

export function haalAlleTaken(): Promise<Taak[]> {
  return verstuur<Taak[]>('/api/taken')
}

export function maakTaak(titel: string, omschrijving: string): Promise<Taak> {
  return verstuur<Taak>('/api/taken', jsonInit('POST', { titel, omschrijving }))
}

export function wijzigTaak(id: number, titel: string, omschrijving: string): Promise<Taak> {
  return verstuur<Taak>(`/api/taken/${id}`, jsonInit('PATCH', { titel, omschrijving }))
}

export function zetStatus(id: number, status: Status, positie?: number): Promise<Taak> {
  const body = positie === undefined ? { status } : { status, positie }
  return verstuur<Taak>(`/api/taken/${id}/status`, jsonInit('PATCH', body))
}

export async function verwijderTaak(id: number): Promise<void> {
  const res = await haal(`/api/taken/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(await leesFout(res))
}
