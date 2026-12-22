import { useCallback, useEffect, useState } from 'react'
import { haalTaken, nieuwsteEerst } from './api'
import type { Status, Taak } from './taken'

export type Laadstand =
  { soort: 'laden' } | { soort: 'fout'; melding: string } | { soort: 'klaar'; taken: Taak[] }

/** Haalt de taken met een status op, nieuwste eerst. */
export function useTaken(status: Status, ververs = 0) {
  const [stand, setStand] = useState<Laadstand>({ soort: 'laden' })
  const [poging, setPoging] = useState(0)

  useEffect(() => {
    let actief = true
    haalTaken(status)
      .then((taken) => {
        if (actief) setStand({ soort: 'klaar', taken: nieuwsteEerst(taken) })
      })
      .catch((e: unknown) => {
        if (actief) {
          setStand({ soort: 'fout', melding: e instanceof Error ? e.message : 'Loading failed.' })
        }
      })
    return () => {
      actief = false
    }
  }, [status, poging, ververs])

  const opnieuw = useCallback(() => {
    setStand({ soort: 'laden' })
    setPoging((p) => p + 1)
  }, [])

  return { stand, opnieuw }
}
