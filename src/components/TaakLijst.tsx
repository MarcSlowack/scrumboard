import type { HTMLAttributes, ReactNode } from 'react'
import { Illustratie } from './Illustratie'
import type { Laadstand } from '../lib/useTaken'
import type { Beeld } from '../lib/beelden'
import type { Taak } from '../lib/taken'

interface Props {
  stand: Laadstand
  leeg: string
  /** Illustratie bij een lege lijst. Laat weg als de pagina de bever zelf al toont. */
  beeld?: Beeld
  onOpnieuw: () => void
  acties?: (taak: Taak) => ReactNode
  /** Extra eigenschappen per taak, bijvoorbeeld om te kunnen slepen. */
  taakProps?: (taak: Taak) => HTMLAttributes<HTMLLIElement> & { draggable?: boolean }
}

/** Toont laden, een fout met opnieuw proberen, of de lijst met taken. */
export function TaakLijst({ stand, leeg, beeld, onOpnieuw, acties, taakProps }: Props) {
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
        {beeld && <Illustratie beeld={beeld} className="leeg-beeld" />}
        <p>{leeg}</p>
      </div>
    )
  }
  return (
    <ul className="taken">
      {stand.taken.map((taak) => (
        <li key={taak.id} className="taak" {...taakProps?.(taak)}>
          <h3>{taak.titel}</h3>
          {taak.omschrijving !== '' && <p>{taak.omschrijving}</p>}
          {acties?.(taak)}
        </li>
      ))}
    </ul>
  )
}
