import type { Status, Taak } from './taken'

/** De vier statussen die samen het bord vormen, van links naar rechts. */
export const BORD_STATUSSEN = ['toDo', 'inProgress', 'onHold', 'done'] as const

export type BordStatus = (typeof BORD_STATUSSEN)[number]

export const STATUS_NAMEN: Record<BordStatus, string> = {
  toDo: 'To Do',
  inProgress: 'In Progress',
  onHold: 'On Hold',
  done: 'Done',
}

/** Wat er in een kolom staat als er geen taken zijn. */
export const LEEG_TEKSTEN: Record<BordStatus, string> = {
  toDo: 'Nothing to do. The beaver is taking a break.',
  inProgress: 'Nothing on the printing press right now.',
  onHold: 'Nothing is standing still. Nice.',
  done: 'Nothing finished yet. It will come.',
}

export type Kolommen = Record<BordStatus, Taak[]>

export interface Wijziging {
  id: number
  status: BordStatus
  positie: number
}

export function isBordStatus(status: Status): status is BordStatus {
  return (BORD_STATUSSEN as readonly string[]).includes(status)
}

/** Verdeelt taken over de vier kolommen, gesorteerd op positie (daarna id). */
export function groepeer(taken: Taak[]): Kolommen {
  const kolommen: Kolommen = { toDo: [], inProgress: [], onHold: [], done: [] }
  for (const taak of taken) {
    if (isBordStatus(taak.status)) kolommen[taak.status].push(taak)
  }
  for (const status of BORD_STATUSSEN) {
    kolommen[status].sort((a, b) => a.positie - b.positie || a.id - b.id)
  }
  return kolommen
}

/** In welke kolom en op welke plek staat de taak? */
export function vind(kolommen: Kolommen, id: number): { status: BordStatus; index: number } | null {
  for (const status of BORD_STATUSSEN) {
    const index = kolommen[status].findIndex((t) => t.id === id)
    if (index !== -1) return { status, index }
  }
  return null
}

/** Geeft nieuwe kolommen waarin de taak op `index` van `naar` staat. Posities lopen weer van 0 op. */
export function verplaats(
  kolommen: Kolommen,
  id: number,
  naar: BordStatus,
  index: number,
): Kolommen {
  const taak = BORD_STATUSSEN.flatMap((s) => kolommen[s]).find((t) => t.id === id)
  if (!taak) return kolommen
  const resultaat = {} as Kolommen
  for (const status of BORD_STATUSSEN) {
    resultaat[status] = kolommen[status].filter((t) => t.id !== id)
  }
  const doel = resultaat[naar]
  const plek = Math.max(0, Math.min(index, doel.length))
  doel.splice(plek, 0, { ...taak, status: naar })
  for (const status of BORD_STATUSSEN) {
    resultaat[status] = resultaat[status].map((t, i) => ({ ...t, positie: i }))
  }
  return resultaat
}

/** Welke taken hebben een andere status of positie dan voor de verplaatsing? */
export function wijzigingen(voor: Kolommen, na: Kolommen): Wijziging[] {
  const oud = new Map<number, Taak>()
  for (const status of BORD_STATUSSEN) for (const t of voor[status]) oud.set(t.id, t)
  const lijst: Wijziging[] = []
  for (const status of BORD_STATUSSEN) {
    for (const t of na[status]) {
      const eerder = oud.get(t.id)
      if (!eerder || eerder.status !== t.status || eerder.positie !== t.positie) {
        lijst.push({ id: t.id, status, positie: t.positie })
      }
    }
  }
  return lijst
}
