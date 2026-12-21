/** Alle statussen van een taak. Backlog en archive zijn lijsten, de rest vormt het bord. */
export const STATUSSEN = ['backlog', 'toDo', 'inProgress', 'onHold', 'done', 'archive'] as const

export type Status = (typeof STATUSSEN)[number]

export const STANDAARD_STATUS: Status = 'backlog'
export const MAX_TITEL = 200
export const MAX_OMSCHRIJVING = 5000

export interface Taak {
  id: number
  titel: string
  omschrijving: string
  status: Status
  positie: number
  aangemaakt: string
  bijgewerkt: string
}

export type Uitkomst<T> = { ok: true; waarde: T } | { ok: false; fout: string }

const goed = <T>(waarde: T): Uitkomst<T> => ({ ok: true, waarde })
const fout = (melding: string): Uitkomst<never> => ({ ok: false, fout: melding })

export function isStatus(waarde: unknown): waarde is Status {
  return typeof waarde === 'string' && (STATUSSEN as readonly string[]).includes(waarde)
}

export function leesStatus(waarde: unknown): Uitkomst<Status> {
  if (isStatus(waarde)) return goed(waarde)
  return fout(`Ongeldige status. Kies uit: ${STATUSSEN.join(', ')}.`)
}

export function leesTitel(waarde: unknown): Uitkomst<string> {
  if (typeof waarde !== 'string') return fout('De titel is verplicht.')
  const titel = waarde.trim()
  if (titel === '') return fout('De titel mag niet leeg zijn.')
  if (titel.length > MAX_TITEL) return fout(`De titel mag maximaal ${MAX_TITEL} tekens hebben.`)
  return goed(titel)
}

export function leesOmschrijving(waarde: unknown): Uitkomst<string> {
  if (typeof waarde !== 'string') return fout('De omschrijving moet tekst zijn.')
  if (waarde.length > MAX_OMSCHRIJVING) {
    return fout(`De omschrijving mag maximaal ${MAX_OMSCHRIJVING} tekens hebben.`)
  }
  return goed(waarde)
}

export function leesPositie(waarde: unknown): Uitkomst<number> {
  if (typeof waarde !== 'number' || !Number.isInteger(waarde) || waarde < 0) {
    return fout('De positie moet een geheel getal van 0 of hoger zijn.')
  }
  return goed(waarde)
}

function alsObject(body: unknown): Uitkomst<Record<string, unknown>> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fout('Stuur een JSON-object.')
  }
  return goed(body as Record<string, unknown>)
}

export interface NieuweTaak {
  titel: string
  omschrijving: string
  status: Status
}

/** Valideert de invoer voor een nieuwe taak. Status is standaard backlog. */
export function leesNieuweTaak(body: unknown): Uitkomst<NieuweTaak> {
  const o = alsObject(body)
  if (!o.ok) return o
  const titel = leesTitel(o.waarde.titel)
  if (!titel.ok) return titel
  const omschrijving =
    o.waarde.omschrijving === undefined ? goed('') : leesOmschrijving(o.waarde.omschrijving)
  if (!omschrijving.ok) return omschrijving
  const status =
    o.waarde.status === undefined ? goed(STANDAARD_STATUS) : leesStatus(o.waarde.status)
  if (!status.ok) return status
  return goed({ titel: titel.waarde, omschrijving: omschrijving.waarde, status: status.waarde })
}

export interface TaakWijziging {
  titel?: string
  omschrijving?: string
  positie?: number
}

/** Valideert een wijziging. De status wijzig je via /status. */
export function leesWijziging(body: unknown): Uitkomst<TaakWijziging> {
  const o = alsObject(body)
  if (!o.ok) return o
  if ('status' in o.waarde) return fout('Wijzig de status via /api/taken/:id/status.')
  const wijziging: TaakWijziging = {}
  if (o.waarde.titel !== undefined) {
    const titel = leesTitel(o.waarde.titel)
    if (!titel.ok) return titel
    wijziging.titel = titel.waarde
  }
  if (o.waarde.omschrijving !== undefined) {
    const omschrijving = leesOmschrijving(o.waarde.omschrijving)
    if (!omschrijving.ok) return omschrijving
    wijziging.omschrijving = omschrijving.waarde
  }
  if (o.waarde.positie !== undefined) {
    const positie = leesPositie(o.waarde.positie)
    if (!positie.ok) return positie
    wijziging.positie = positie.waarde
  }
  if (Object.keys(wijziging).length === 0) return fout('Er is niets om te wijzigen.')
  return goed(wijziging)
}

export interface StatusWijziging {
  status: Status
  positie?: number
}

/** Valideert een statuswijziging. Zonder positie komt de taak onderaan de nieuwe status. */
export function leesStatusWijziging(body: unknown): Uitkomst<StatusWijziging> {
  const o = alsObject(body)
  if (!o.ok) return o
  const status = leesStatus(o.waarde.status)
  if (!status.ok) return status
  if (o.waarde.positie === undefined) return goed({ status: status.waarde })
  const positie = leesPositie(o.waarde.positie)
  if (!positie.ok) return positie
  return goed({ status: status.waarde, positie: positie.waarde })
}
