import { useRef, useState, type DragEvent } from 'react'
import { verwijderTaak, zetStatus } from '../lib/api'
import { useTaken } from '../lib/useTaken'
import { NieuweTaakDialoog } from './NieuweTaakDialoog'
import { TaakLijst } from './TaakLijst'

interface Props {
  /** Meldt welke taak versleept wordt (of `null` als het slepen stopt), zodat de tab Board kan oplichten. */
  onSleep?: (id: number | null) => void
  /** Verandert als een taak buiten de lijst is verplaatst, zodat de lijst opnieuw laadt. */
  ververs?: number
}

export function Backlog({ onSleep, ververs = 0 }: Props) {
  const { stand, opnieuw } = useTaken('backlog', ververs)
  const [actieFout, setActieFout] = useState<string | null>(null)
  const [dialoogOpen, setDialoogOpen] = useState(false)
  const [sleepId, setSleepId] = useState<number | null>(null)
  const nieuweKnop = useRef<HTMLButtonElement>(null)

  async function naarToDo(id: number) {
    setActieFout(null)
    try {
      await zetStatus(id, 'toDo')
      opnieuw()
    } catch (err) {
      setActieFout(err instanceof Error ? err.message : 'Verplaatsen mislukt.')
    }
  }

  async function verwijder(id: number, titel: string) {
    if (
      !window.confirm(
        `Weet je zeker dat je "${titel}" wilt verwijderen? Dit kan niet ongedaan worden.`,
      )
    ) {
      return
    }
    setActieFout(null)
    try {
      await verwijderTaak(id)
      opnieuw()
    } catch (err) {
      setActieFout(err instanceof Error ? err.message : 'Verwijderen mislukt.')
    }
  }

  function sluitDialoog() {
    setDialoogOpen(false)
    nieuweKnop.current?.focus()
  }

  function beginSleep(e: DragEvent, id: number) {
    // Een sleep die op een knop (zoals het vuilbakje) begint, is geen sleepactie.
    if (e.target instanceof Element && e.target.closest('button')) {
      e.preventDefault()
      return
    }
    setSleepId(id)
    onSleep?.(id)
    const dt: DataTransfer | undefined = e.dataTransfer
    if (dt) {
      dt.effectAllowed = 'move'
      dt.setData('text/plain', String(id))
    }
  }

  function eindSleep() {
    setSleepId(null)
    onSleep?.(null)
  }

  return (
    <section aria-labelledby="backlog-kop" className="backlog">
      <div className="backlog-kop">
        <h2 id="backlog-kop" className="alleen-schermlezer">
          Backlog
        </h2>
        <button
          ref={nieuweKnop}
          type="button"
          className="stempel"
          onClick={() => setDialoogOpen(true)}
        >
          <span className="stempel-plus" aria-hidden="true">
            +
          </span>
          Nieuwe taak
        </button>
      </div>
      {actieFout && (
        <p role="alert" className="melding-fout">
          {actieFout}
        </p>
      )}
      <div className="backlog-inhoud">
        <div className="backlog-lijst">
          <TaakLijst
            stand={stand}
            leeg="De backlog is leeg. De bever wacht op een nieuwe taak."
            onOpnieuw={opnieuw}
            taakProps={(taak) => ({
              draggable: true,
              className: sleepId === taak.id ? 'taak slepen' : 'taak',
              onDragStart: (e) => beginSleep(e, taak.id),
              onDragEnd: eindSleep,
            })}
            acties={(taak) => (
              <>
                <button
                  type="button"
                  className="naar-todo"
                  aria-label={`Naar To Do: ${taak.titel}`}
                  onClick={() => naarToDo(taak.id)}
                >
                  Naar To Do
                </button>
                <button
                  type="button"
                  className="vuilbak"
                  draggable={false}
                  aria-label={`Verwijder taak: ${taak.titel}`}
                  onClick={() => verwijder(taak.id, taak.titel)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="20"
                    height="20"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </>
            )}
          />
        </div>
      </div>
      {dialoogOpen && <NieuweTaakDialoog onAangemaakt={opnieuw} onSluit={sluitDialoog} />}
    </section>
  )
}
