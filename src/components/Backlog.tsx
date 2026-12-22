import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { verwijderTaak, zetStatus } from '../lib/api'
import type { SleepProps } from '../lib/paginas'
import { useTaken } from '../lib/useTaken'
import { NieuweTaakDialoog } from './NieuweTaakDialoog'
import { TaakLijst } from './TaakLijst'

export function Backlog({ onSleep, onToetsTab, onNaarTab, ververs = 0 }: SleepProps) {
  const { stand, opnieuw } = useTaken('backlog', ververs)
  const [actieFout, setActieFout] = useState<string | null>(null)
  const [dialoogOpen, setDialoogOpen] = useState(false)
  const [sleepId, setSleepId] = useState<number | null>(null)
  // Met het toetsenbord opgepakt: de taak en of de tab Board gekozen is.
  const [gepakt, setGepakt] = useState<{ id: number; opTab: boolean } | null>(null)
  const [melding, setMelding] = useState('')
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
    onSleep?.({ id, van: 'backlog' })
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

  function stopToetsenbord(tekst: string) {
    setGepakt(null)
    setMelding(tekst)
    onToetsTab?.(false)
    onSleep?.(null)
  }

  /** Toetsenbord: spatie pakt op, pijl omhoog of rechts kiest de tab Board, spatie laat los. */
  function toets(e: KeyboardEvent, id: number, titel: string) {
    if (e.target !== e.currentTarget) return
    const actief = gepakt?.id === id ? gepakt : null
    if (!actief) {
      if (e.key !== ' ' && e.key !== 'Enter') return
      e.preventDefault()
      setGepakt({ id, opTab: false })
      onSleep?.({ id, van: 'backlog' })
      setMelding(
        `${titel} opgepakt. Pijl omhoog of naar rechts kiest de tab Board, spatie laat los, Escape annuleert.`,
      )
      return
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault()
      setGepakt({ id, opTab: true })
      onToetsTab?.(true)
      setMelding('Tab Board gekozen. Spatie laat los.')
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault()
      setGepakt({ id, opTab: false })
      onToetsTab?.(false)
      setMelding(`${titel} staat weer in de lijst.`)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      stopToetsenbord('Verplaatsen geannuleerd.')
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (actief.opTab) {
        stopToetsenbord(`${titel} staat nu op To Do.`)
        onNaarTab?.(id, 'backlog')
      } else {
        stopToetsenbord('Verplaatsen geannuleerd.')
      }
    }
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
              tabIndex: 0,
              className: ['taak', (sleepId === taak.id || gepakt?.id === taak.id) && 'slepen']
                .filter(Boolean)
                .join(' '),
              onDragStart: (e) => beginSleep(e, taak.id),
              onDragEnd: eindSleep,
              onKeyDown: (e) => toets(e, taak.id, taak.titel),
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
      <p aria-live="polite" className="alleen-schermlezer">
        {melding}
      </p>
      {dialoogOpen && <NieuweTaakDialoog onAangemaakt={opnieuw} onSluit={sluitDialoog} />}
    </section>
  )
}
