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

async function verstuur<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch {
    throw new Error('The server is not reachable. Check your connection.')
  }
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
  let res: Response
  try {
    res = await fetch(`/api/taken/${id}`, { method: 'DELETE' })
  } catch {
    throw new Error('The server is not reachable. Check your connection.')
  }
  if (!res.ok) throw new Error(await leesFout(res))
}
