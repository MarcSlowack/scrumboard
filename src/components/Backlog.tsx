import { useRef, useState, type DragEvent } from 'react'
import { zetStatus } from '../lib/api'
import { BEVER_PAUZE } from '../lib/beelden'
import { useTaken } from '../lib/useTaken'
import { Illustratie } from './Illustratie'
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

  function sluitDialoog() {
    setDialoogOpen(false)
    nieuweKnop.current?.focus()
  }

  function beginSleep(e: DragEvent, id: number) {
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
        <h2 id="backlog-kop">Backlog</h2>
        <button
          ref={nieuweKnop}
          type="button"
          className="primair"
          onClick={() => setDialoogOpen(true)}
        >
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
              <button
                type="button"
                className="naar-todo"
                aria-label={`Naar To Do: ${taak.titel}`}
                onClick={() => naarToDo(taak.id)}
              >
                Naar To Do
              </button>
            )}
          />
        </div>
        <Illustratie beeld={BEVER_PAUZE} className="backlog-bever" />
      </div>
      {dialoogOpen && <NieuweTaakDialoog onAangemaakt={opnieuw} onSluit={sluitDialoog} />}
    </section>
  )
}
