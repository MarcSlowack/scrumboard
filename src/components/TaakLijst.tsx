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
  /** Staat rechts van de titel, op de eerste regel. */
  titelActie?: (taak: Taak) => ReactNode
  /** Een klik op de taak (of Enter) opent de taak om te bewerken. */
  onBewerk?: (taak: Taak) => void
  /** Extra eigenschappen per taak, bijvoorbeeld om te kunnen slepen. */
  taakProps?: (taak: Taak) => HTMLAttributes<HTMLLIElement> & { draggable?: boolean }
}

/** Toont laden, een fout met opnieuw proberen, of de lijst met taken. */
export function TaakLijst({
  stand,
  leeg,
  beeld,
  onOpnieuw,
  acties,
  titelActie,
  onBewerk,
  taakProps,
}: Props) {
  if (stand.soort === 'laden') return <p role="status">Loading tasks…</p>
  if (stand.soort === 'fout') {
    return (
      <div role="alert" className="melding melding-fout">
        <p>{stand.melding}</p>
        <button type="button" onClick={onOpnieuw}>
          Try again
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
      {stand.taken.map((taak) => {
        const extra = taakProps?.(taak)
        return (
          <li
            key={taak.id}
            {...extra}
            className={[extra?.className ?? 'taak', onBewerk && 'bewerkbaar']
              .filter(Boolean)
              .join(' ')}
            tabIndex={extra?.tabIndex ?? (onBewerk ? 0 : undefined)}
            onKeyDown={
              extra?.onKeyDown ??
              (onBewerk
                ? (e) => {
                    // Enter of spatie op de kaart zelf opent de taak.
                    if (e.target !== e.currentTarget) return
                    if (e.key !== 'Enter' && e.key !== ' ') return
                    e.preventDefault()
                    onBewerk(taak)
                  }
                : undefined)
            }
            onClick={
              onBewerk
                ? (e) => {
                    // Knoppen op de kaart doen hun eigen werk.
                    if (e.target instanceof Element && e.target.closest('button')) return
                    onBewerk(taak)
                  }
                : undefined
            }
          >
            <div className="taak-kop">
              <h3>{taak.titel}</h3>
              {titelActie?.(taak)}
            </div>
            {taak.omschrijving !== '' && <p>{taak.omschrijving}</p>}
            {acties?.(taak)}
          </li>
        )
      })}
    </ul>
  )
}
