import { PAGINAS, type Pagina } from '../lib/paginas'

interface Props {
  actief: Pagina
  onKies: (pagina: Pagina) => void
}

export function Navigatie({ actief, onKies }: Props) {
  return (
    <nav aria-label="Hoofdnavigatie" className="tabs">
      {PAGINAS.map((p) => (
        <button
          key={p.id}
          type="button"
          className="tab"
          aria-current={p.id === actief ? 'page' : undefined}
          onClick={() => onKies(p.id)}
        >
          {p.naam}
        </button>
      ))}
    </nav>
  )
}
