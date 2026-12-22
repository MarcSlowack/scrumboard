import { useState, type DragEvent } from 'react'
import { PAGINAS, type Pagina } from '../lib/paginas'

interface Props {
  actief: Pagina
  onKies: (pagina: Pagina) => void
  /** De enige tab die nu mag oplichten omdat een taak daarop losgelaten mag worden. */
  doel?: Pagina | null
  /** Er wordt gesleept: tabs waarop loslaten niet mag, worden gedimd. */
  sleept?: boolean
  /** Het toetsenbord heeft dit doel gekozen: de tab toont dezelfde rand als bij slepen erboven. */
  gekozen?: boolean
  /** Een taak is losgelaten op de toegelaten tab. */
  onLaatLos?: (pagina: Pagina) => void
}

export function Navigatie({
  actief,
  onKies,
  doel = null,
  sleept = false,
  gekozen = false,
  onLaatLos,
}: Props) {
  const [erboven, setErboven] = useState(false)

  function laatLos(e: DragEvent, pagina: Pagina) {
    e.preventDefault()
    setErboven(false)
    onLaatLos?.(pagina)
  }

  return (
    <nav aria-label="Main navigation" className="tabs">
      {PAGINAS.map((p) => {
        const isDoel = p.id === doel
        const klassen = [
          'tab',
          isDoel && 'tab-doel',
          isDoel && (erboven || gekozen) && 'tab-erboven',
          sleept && !isDoel && 'tab-gedimd',
        ]
        return (
          <button
            key={p.id}
            type="button"
            className={klassen.filter(Boolean).join(' ')}
            aria-current={p.id === actief ? 'page' : undefined}
            onClick={() => onKies(p.id)}
            onDragOver={isDoel ? (e) => (e.preventDefault(), setErboven(true)) : undefined}
            onDragLeave={
              isDoel
                ? (e) => {
                    // Over een kind van de tab heen gaan is niet de tab verlaten.
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setErboven(false)
                  }
                : undefined
            }
            onDrop={isDoel ? (e) => laatLos(e, p.id) : undefined}
          >
            {p.naam}
            {isDoel && (erboven || gekozen) && (
              <span className="tab-plek" aria-hidden="true">
                Drop here
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
