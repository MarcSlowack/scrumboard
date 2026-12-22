import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { zetStatus } from '../lib/api'
import type { SleepProps } from '../lib/paginas'
import type { Taak } from '../lib/taken'
import { useTaken } from '../lib/useTaken'
import { TaakDialoog } from './TaakDialoog'
import { TaakLijst } from './TaakLijst'
import { VerwijderKnop } from './VerwijderKnop'

export function Backlog({ onSleep, onToetsTab, onNaarTab, ververs = 0 }: SleepProps) {
  const { stand, opnieuw } = useTaken('backlog', ververs)
  const [actieFout, setActieFout] = useState<string | null>(null)
  const [dialoogOpen, setDialoogOpen] = useState(false)
  const [bewerk, setBewerk] = useState<Taak | null>(null)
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
      setActieFout(err instanceof Error ? err.message : 'Moving failed.')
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
  function toets(e: KeyboardEvent, taak: Taak) {
    if (e.target !== e.currentTarget) return
    const { id, titel } = taak
    const actief = gepakt?.id === id ? gepakt : null
    if (!actief) {
      if (e.key === 'Enter') {
        // Enter opent de taak, spatie pakt hem op.
        e.preventDefault()
        setBewerk(taak)
        return
      }
      if (e.key !== ' ') return
      e.preventDefault()
      setGepakt({ id, opTab: false })
      onSleep?.({ id, van: 'backlog' })
      setMelding(
        `${titel} picked up. Arrow up or right chooses the Board tab, space drops, Escape cancels.`,
      )
      return
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault()
      setGepakt({ id, opTab: true })
      onToetsTab?.(true)
      setMelding('Board tab chosen. Space drops.')
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault()
      setGepakt({ id, opTab: false })
      onToetsTab?.(false)
      setMelding(`${titel} is back in the list.`)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      stopToetsenbord('Move cancelled.')
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (actief.opTab) {
        stopToetsenbord(`${titel} is now in To Do.`)
        onNaarTab?.(id, 'backlog')
      } else {
        stopToetsenbord('Move cancelled.')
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
          New task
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
            leeg="The backlog is empty. The beaver is waiting for a new task."
            onOpnieuw={opnieuw}
            onBewerk={setBewerk}
            taakProps={(taak) => ({
              draggable: true,
              tabIndex: 0,
              className: ['taak', (sleepId === taak.id || gepakt?.id === taak.id) && 'slepen']
                .filter(Boolean)
                .join(' '),
              onDragStart: (e) => beginSleep(e, taak.id),
              onDragEnd: eindSleep,
              onKeyDown: (e) => toets(e, taak),
            })}
            acties={(taak) => (
              <>
                <button
                  type="button"
                  className="naar-todo"
                  aria-label={`Move to To Do: ${taak.titel}`}
                  onClick={() => naarToDo(taak.id)}
                >
                  Move to To Do
                </button>
              </>
            )}
            titelActie={(taak) => (
              <VerwijderKnop taak={taak} onVerwijderd={opnieuw} onFout={setActieFout} />
            )}
          />
        </div>
      </div>
      <p aria-live="polite" className="alleen-schermlezer">
        {melding}
      </p>
      {dialoogOpen && <TaakDialoog onOpgeslagen={opnieuw} onSluit={sluitDialoog} />}
      {bewerk && (
        <TaakDialoog taak={bewerk} onOpgeslagen={opnieuw} onSluit={() => setBewerk(null)} />
      )}
    </section>
  )
}
