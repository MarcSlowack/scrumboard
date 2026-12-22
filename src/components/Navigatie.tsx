import { useState, type DragEvent } from 'react'
import { PAGINAS, type Pagina } from '../lib/paginas'

interface Props {
  actief: Pagina
  onKies: (pagina: Pagina) => void
  /** De enige tab die nu mag oplichten omdat een taak daarop losgelaten mag worden. */
  doel?: Pagina | null
  /** Het toetsenbord heeft dit doel gekozen: de tab toont dezelfde rand als bij slepen erboven. */
  gekozen?: boolean
  /** Een taak is losgelaten op de toegelaten tab. */
  onLaatLos?: (pagina: Pagina) => void
}

export function Navigatie({ actief, onKies, doel = null, gekozen = false, onLaatLos }: Props) {
  const [erboven, setErboven] = useState(false)

  function laatLos(e: DragEvent, pagina: Pagina) {
    e.preventDefault()
    setErboven(false)
    onLaatLos?.(pagina)
  }

  return (
    <nav aria-label="Hoofdnavigatie" className="tabs">
      {PAGINAS.map((p) => {
        const isDoel = p.id === doel
        const klassen = [
          'tab',
          isDoel && 'tab-doel',
          isDoel && (erboven || gekozen) && 'tab-erboven',
        ]
        return (
          <button
            key={p.id}
            type="button"
            className={klassen.filter(Boolean).join(' ')}
            aria-current={p.id === actief ? 'page' : undefined}
            onClick={() => onKies(p.id)}
            onDragOver={isDoel ? (e) => (e.preventDefault(), setErboven(true)) : undefined}
            onDragLeave={isDoel ? () => setErboven(false) : undefined}
            onDrop={isDoel ? (e) => laatLos(e, p.id) : undefined}
          >
            {p.naam}
          </button>
        )
      })}
    </nav>
  )
}
