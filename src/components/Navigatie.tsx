import { useState, type DragEvent } from 'react'
import { PAGINAS, type Pagina } from '../lib/paginas'

interface Props {
  actief: Pagina
  onKies: (pagina: Pagina) => void
  /** Wordt er een taak gesleept? Dan licht de tab Board op als doel. */
  sleept?: boolean
  /** Een taak is losgelaten op de tab Board. */
  onLaatLosOpBoard?: () => void
}

export function Navigatie({ actief, onKies, sleept = false, onLaatLosOpBoard }: Props) {
  const [erboven, setErboven] = useState(false)

  function laatLos(e: DragEvent) {
    e.preventDefault()
    setErboven(false)
    onLaatLosOpBoard?.()
  }

  return (
    <nav aria-label="Hoofdnavigatie" className="tabs">
      {PAGINAS.map((p) => {
        const doel = p.id === 'board' && sleept
        const klassen = ['tab', doel && 'tab-doel', doel && erboven && 'tab-erboven']
        return (
          <button
            key={p.id}
            type="button"
            className={klassen.filter(Boolean).join(' ')}
            aria-current={p.id === actief ? 'page' : undefined}
            onClick={() => onKies(p.id)}
            onDragOver={doel ? (e) => (e.preventDefault(), setErboven(true)) : undefined}
            onDragLeave={doel ? () => setErboven(false) : undefined}
            onDrop={doel ? laatLos : undefined}
          >
            {p.naam}
          </button>
        )
      })}
    </nav>
  )
}
