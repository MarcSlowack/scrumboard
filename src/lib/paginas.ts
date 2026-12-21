export const PAGINAS = [
  { id: 'backlog', naam: 'Backlog' },
  { id: 'board', naam: 'Board' },
  { id: 'archive', naam: 'Archive' },
] as const

export type Pagina = (typeof PAGINAS)[number]['id']
