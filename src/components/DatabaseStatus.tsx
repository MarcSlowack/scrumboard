import { useEffect, useState } from 'react'
import { type DatabaseToestand, toestandTekst, toestandUitAntwoord } from '../lib/gezondheid'

/** Toont of de app de database bereikt, via /api/gezondheid. */
export function DatabaseStatus() {
  const [toestand, setToestand] = useState<DatabaseToestand>('laden')

  useEffect(() => {
    let actief = true
    fetch('/api/gezondheid')
      .then(async (res) => toestandUitAntwoord(res.status, await res.json().catch(() => null)))
      .catch((): DatabaseToestand => 'fout')
      .then((t) => {
        if (actief) setToestand(t)
      })
    return () => {
      actief = false
    }
  }, [])

  return (
    <p className={`db-status db-${toestand}`} role="status">
      {toestandTekst(toestand)}
    </p>
  )
}
