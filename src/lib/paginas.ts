import type { Status } from './taken'

export const PAGINAS = [
  { id: 'backlog', naam: 'Backlog' },
  { id: 'board', naam: 'Board' },
  { id: 'archive', naam: 'Archive' },
] as const

export type Pagina = (typeof PAGINAS)[number]['id']

/** Een taak die versleept wordt: welke taak, en met welke status hij begon. */
export interface Sleep {
  id: number
  van: Status
}

/** Wat de App aan een pagina met sleepbare taken doorgeeft. */
export interface SleepProps {
  /** Meldt welke taak versleept wordt (of `null` als het slepen stopt), zodat de toegelaten tab oplicht. */
  onSleep?: (sleep: Sleep | null) => void
  /** Het toetsenbord heeft de toegelaten tab gekozen (of verlaat hem weer). */
  onToetsTab?: (gekozen: boolean) => void
  /** Een taak is met het toetsenbord op de toegelaten tab losgelaten. */
  onNaarTab?: (id: number, van: Status) => void
  /** Verandert als een taak buiten de pagina is verplaatst, zodat de lijst opnieuw laadt. */
  ververs?: number
}

/**
 * De tab waarop je een taak met deze status mag loslaten, en de status die hij daar krijgt.
 * Backlog gaat naar Board (To Do), To Do terug naar Backlog, Done naar Archive. De rest mag niet.
 */
export function tabDoel(van: Status): { pagina: Pagina; status: Status } | null {
  switch (van) {
    case 'backlog':
      return { pagina: 'board', status: 'toDo' }
    case 'toDo':
      return { pagina: 'backlog', status: 'backlog' }
    case 'done':
      return { pagina: 'archive', status: 'archive' }
    default:
      return null
  }
}
