/** De toestand van de verbinding met de database, zoals de startpagina die toont. */
export type DatabaseToestand = 'laden' | 'verbonden' | 'fout'

/** Leidt de toestand af uit het antwoord van /api/gezondheid. */
export function toestandUitAntwoord(status: number, body: unknown): DatabaseToestand {
  if (status !== 200 || typeof body !== 'object' || body === null) return 'fout'
  return 'ok' in body && body.ok === true ? 'verbonden' : 'fout'
}

/** Korte zin voor de gebruiker bij elke toestand. */
export function toestandTekst(toestand: DatabaseToestand): string {
  switch (toestand) {
    case 'laden':
      return 'De verbinding met de database wordt gecontroleerd.'
    case 'verbonden':
      return 'De database is verbonden.'
    case 'fout':
      return 'De database is nog niet bereikbaar.'
  }
}
