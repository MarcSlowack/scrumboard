import type { ReactNode } from 'react'
import { Illustratie } from './Illustratie'
import type { Laadstand } from '../lib/useTaken'
import type { Beeld } from '../lib/beelden'
import type { Taak } from '../lib/taken'

interface Props {
  stand: Laadstand
  leeg: string
  beeld: Beeld
  onOpnieuw: () => void
  acties?: (taak: Taak) => ReactNode
}

/** Toont laden, een fout met opnieuw proberen, of de lijst met taken. */
export function TaakLijst({ stand, leeg, beeld, onOpnieuw, acties }: Props) {
  if (stand.soort === 'laden') return <p role="status">Taken laden…</p>
  if (stand.soort === 'fout') {
    return (
      <div role="alert" className="melding melding-fout">
        <p>{stand.melding}</p>
        <button type="button" onClick={onOpnieuw}>
          Opnieuw proberen
        </button>
      </div>
    )
  }
  if (stand.taken.length === 0) {
    return (
      <div className="leeg-staat">
        <Illustratie beeld={beeld} className="leeg-beeld" />
        <p>{leeg}</p>
      </div>
    )
  }
  return (
    <ul className="taken">
      {stand.taken.map((taak) => (
        <li key={taak.id} className="taak">
          <h3>{taak.titel}</h3>
          {taak.omschrijving !== '' && <p>{taak.omschrijving}</p>}
          {acties?.(taak)}
        </li>
      ))}
    </ul>
  )
}
