import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import { haalAlleTaken, zetStatus } from '../lib/api'
import {
  BORD_STATUSSEN,
  LEEG_TEKSTEN,
  STATUS_NAMEN,
  groepeer,
  verplaats,
  vind,
  wijzigingen,
  type BordStatus,
  type Kolommen,
} from '../lib/bord'
import type { SleepProps } from '../lib/paginas'
import type { Taak } from '../lib/taken'
import { TaakDialoog } from './TaakDialoog'

type Stand = { soort: 'laden' } | { soort: 'fout'; melding: string } | { soort: 'klaar' }

/** Een taak die met het toetsenbord is opgepakt, met het bord zoals het was en of een tab gekozen is. */
interface Gepakt {
  id: number
  origineel: Kolommen
  opTab: boolean
}

const foutTekst = (e: unknown, standaard: string) => (e instanceof Error ? e.message : standaard)

const UITLEG = 'Space picks up a task. Arrow keys move it, space drops it, Escape cancels.'

/** Een plek in een kolom waar de taak terechtkomt als je loslaat. */
interface Plek {
  status: BordStatus
  index: number
}

export function Board({ onSleep, onToetsTab, onNaarTab, ververs = 0 }: SleepProps) {
  const [stand, setStand] = useState<Stand>({ soort: 'laden' })
  const [kolommen, setKolommen] = useState<Kolommen>(() => groepeer([]))
  const [actieFout, setActieFout] = useState<string | null>(null)
  const [bezig, setBezig] = useState(false)
  const [sleepId, setSleepId] = useState<number | null>(null)
  const [gepakt, setGepakt] = useState<Gepakt | null>(null)
  const [melding, setMelding] = useState('')
  const [poging, setPoging] = useState(0)
  const [boven, setBoven] = useState<Plek | null>(null)
  const [bewerk, setBewerk] = useState<Taak | null>(null)
  const bordRef = useRef<HTMLDivElement>(null)
  const fokusId = useRef<number | null>(null)

  useEffect(() => {
    let actief = true
    haalAlleTaken()
      .then((taken) => {
        if (!actief) return
        setKolommen(groepeer(taken))
        setStand({ soort: 'klaar' })
      })
      .catch((e: unknown) => {
        if (actief) setStand({ soort: 'fout', melding: foutTekst(e, 'Loading failed.') })
      })
    return () => {
      actief = false
    }
  }, [poging, ververs])

  // Een kaart die van kolom wisselt wordt opnieuw opgebouwd. Zet de focus daarna terug.
  useEffect(() => {
    const id = fokusId.current
    if (id === null) return
    fokusId.current = null
    bordRef.current?.querySelector<HTMLElement>(`[data-taak="${id}"]`)?.focus()
  }, [kolommen, gepakt])

  const opnieuw = useCallback(() => {
    setStand({ soort: 'laden' })
    setPoging((p) => p + 1)
  }, [])

  /** Slaat de wijzigingen tussen `voor` en `nieuw` op. Bij een fout laden we het bord opnieuw. */
  async function bewaar(voor: Kolommen, nieuw: Kolommen) {
    const lijst = wijzigingen(voor, nieuw)
    if (lijst.length === 0) return
    setActieFout(null)
    setKolommen(nieuw)
    setBezig(true)
    try {
      for (const w of lijst) await zetStatus(w.id, w.status, w.positie)
    } catch (e) {
      setActieFout(foutTekst(e, 'Saving failed.'))
      opnieuw()
    } finally {
      setBezig(false)
    }
  }

  function zet(id: number, naar: BordStatus, index: number) {
    if (bezig) return
    void bewaar(kolommen, verplaats(kolommen, id, naar, index))
  }

  function beginSleep(e: DragEvent, id: number, status: BordStatus) {
    // Een sleep die op een knop begint, is geen sleepactie.
    if (e.target instanceof Element && e.target.closest('button')) {
      e.preventDefault()
      return
    }
    setSleepId(id)
    onSleep?.({ id, van: status })
    const dt: DataTransfer | undefined = e.dataTransfer
    if (dt) {
      dt.effectAllowed = 'move'
      dt.setData('text/plain', String(id))
    }
  }

  function eindSleep() {
    setSleepId(null)
    setBoven(null)
    onSleep?.(null)
  }

  /** Boven de helft van een kaart komt de taak ervoor, eronder erna. Boven lege ruimte komt hij onderaan. */
  function bepaalPlek(e: DragEvent, status: BordStatus): Plek {
    const kaart = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-taak]') : null
    if (!kaart) {
      // Boven de plek zelf blijft de plek staan.
      if (e.target instanceof Element && e.target.closest('.plek') && boven?.status === status) {
        return boven
      }
      return { status, index: kolommen[status].length }
    }
    const index = kolommen[status].findIndex((t) => t.id === Number(kaart.dataset.taak))
    const vak = kaart.getBoundingClientRect()
    const onderHelft = e.clientY > vak.top + vak.height / 2
    return { status, index: index + (onderHelft ? 1 : 0) }
  }

  function sleepOver(e: DragEvent, status: BordStatus) {
    if (sleepId === null) return
    e.preventDefault()
    const plek = bepaalPlek(e, status)
    if (boven?.status !== plek.status || boven.index !== plek.index) setBoven(plek)
  }

  function laatLosOp(e: DragEvent, status: BordStatus) {
    e.preventDefault()
    const id = sleepId
    const plek = boven?.status === status ? boven : bepaalPlek(e, status)
    eindSleep()
    if (id === null) return
    // De index telt de sleepte taak zelf mee. Verwijder die eerst, dan schuift alles erna een op.
    const huidig = vind(kolommen, id)
    const index =
      huidig?.status === status && huidig.index < plek.index ? plek.index - 1 : plek.index
    zet(id, status, index)
  }

  function stopToetsenbord(tekst: string) {
    setGepakt(null)
    setMelding(tekst)
    onToetsTab?.(false)
    onSleep?.(null)
  }

  /** Zet de opgepakte taak op een nieuwe plek in het voorbeeld; opslaan gebeurt pas bij loslaten. */
  function toonOp(g: Gepakt, naar: BordStatus, index: number) {
    const nieuw = verplaats(kolommen, g.id, naar, index)
    fokusId.current = g.id
    setKolommen(nieuw)
    setGepakt({ ...g, opTab: false })
    onToetsTab?.(false)
    onSleep?.({ id: g.id, van: naar })
    const plek = vind(nieuw, g.id)
    setMelding(
      `${STATUS_NAMEN[naar]}, position ${(plek?.index ?? 0) + 1} of ${nieuw[naar].length}.`,
    )
  }

  function kiesTab(g: Gepakt, tab: string) {
    fokusId.current = g.id
    setGepakt({ ...g, opTab: true })
    onToetsTab?.(true)
    setMelding(`${tab} tab chosen. Space drops.`)
  }

  function toets(e: KeyboardEvent, id: number) {
    if (e.target !== e.currentTarget) return
    const plek = vind(kolommen, id)
    if (!plek) return
    const { status, index } = plek
    const kolomNr = BORD_STATUSSEN.indexOf(status)

    if (!gepakt || gepakt.id !== id) {
      if (e.key !== ' ' && e.key !== 'Enter') return
      e.preventDefault()
      if (bezig) return
      fokusId.current = id
      setGepakt({ id, origineel: kolommen, opTab: false })
      onSleep?.({ id, van: status })
      setMelding(`Task picked up. ${UITLEG}`)
      return
    }

    const g = gepakt
    // To Do kan links naar de tab Backlog, Done rechts naar de tab Archive.
    const tabToets = status === 'toDo' ? 'ArrowLeft' : status === 'done' ? 'ArrowRight' : null
    const tabNaam = status === 'toDo' ? 'Backlog' : 'Archive'

    if (e.key === 'Escape') {
      e.preventDefault()
      fokusId.current = id
      setKolommen(g.origineel)
      stopToetsenbord('Move cancelled.')
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (g.opTab) {
        const van = status
        stopToetsenbord('Task moved.')
        onNaarTab?.(id, van)
      } else {
        stopToetsenbord(`Task saved in ${STATUS_NAMEN[status]}.`)
        void bewaar(g.origineel, kolommen)
      }
    } else if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      if (g.opTab) {
        // Elke andere pijl dan die naar de tab brengt de taak terug op het bord.
        if (e.key !== tabToets) toonOp(g, status, index)
        return
      }
      if (e.key === tabToets) {
        kiesTab(g, tabNaam)
      } else if (e.key === 'ArrowLeft' && kolomNr > 0) {
        toonOp(g, BORD_STATUSSEN[kolomNr - 1], index)
      } else if (e.key === 'ArrowRight' && kolomNr < BORD_STATUSSEN.length - 1) {
        toonOp(g, BORD_STATUSSEN[kolomNr + 1], index)
      } else if (e.key === 'ArrowUp' && index > 0) {
        toonOp(g, status, index - 1)
      } else if (e.key === 'ArrowDown' && index < kolommen[status].length - 1) {
        toonOp(g, status, index + 1)
      }
    }
  }

  return (
    <section aria-labelledby="board-kop">
      <h2 id="board-kop" className="alleen-schermlezer">
        Board
      </h2>
      <p id="bord-uitleg" className="alleen-schermlezer">
        {UITLEG} From To Do, arrow left goes to the Backlog tab. From Done, arrow right goes to the
        Archive tab.
      </p>
      <p aria-live="polite" className="alleen-schermlezer">
        {melding}
      </p>
      {actieFout && (
        <p role="alert" className="melding-fout">
          {actieFout}
        </p>
      )}
      {stand.soort === 'laden' && <p role="status">Loading tasks…</p>}
      {stand.soort === 'fout' && (
        <div role="alert" className="melding melding-fout">
          <p>{stand.melding}</p>
          <button type="button" onClick={opnieuw}>
            Try again
          </button>
        </div>
      )}
      {stand.soort === 'klaar' && (
        <div
          className={sleepId !== null || gepakt ? 'bord sleept' : 'bord'}
          ref={bordRef}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setBoven(null)
          }}
        >
          {BORD_STATUSSEN.map((status) => {
            const taken = kolommen[status]
            const kopId = `kolom-${status}`
            return (
              <section
                key={status}
                className={`kolom kolom-${status}`}
                aria-labelledby={kopId}
                onDragOver={(e) => sleepOver(e, status)}
                onDrop={(e) => laatLosOp(e, status)}
              >
                <h3 id={kopId}>
                  {STATUS_NAMEN[status]} <span className="aantal">({taken.length})</span>
                </h3>
                {taken.length === 0 && boven?.status !== status && (
                  <p className="leeg">{LEEG_TEKSTEN[status]}</p>
                )}
                <ul className="taken">
                  {[...taken, null].map((taak, index) => {
                    const plek = boven?.status === status && boven.index === index
                    const slot = plek && (
                      <li key="plek" className="plek" aria-hidden="true">
                        Drop here
                      </li>
                    )
                    if (!taak) return slot
                    return (
                      <Fragment key={taak.id}>
                        {slot}
                        <li
                          data-taak={taak.id}
                          className={
                            sleepId === taak.id
                              ? 'taak slepen'
                              : gepakt?.id === taak.id
                                ? 'taak slepen gepakt'
                                : 'taak'
                          }
                          draggable={!bezig}
                          tabIndex={0}
                          aria-describedby="bord-uitleg"
                          onDragStart={(e) => beginSleep(e, taak.id, status)}
                          onDragEnd={eindSleep}
                          onClick={(e) => {
                            // Knoppen op de kaart doen hun eigen werk.
                            if (e.target instanceof Element && e.target.closest('button')) return
                            setBewerk(taak)
                          }}
                          onKeyDown={(e) => toets(e, taak.id)}
                        >
                          <h4>{taak.titel}</h4>
                          {taak.omschrijving !== '' && <p>{taak.omschrijving}</p>}
                          <button
                            type="button"
                            className="bewerk"
                            draggable={false}
                            aria-label={`Edit task: ${taak.titel}`}
                            onClick={() => setBewerk(taak)}
                          >
                            Edit
                          </button>
                        </li>
                      </Fragment>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      {bewerk && (
        <TaakDialoog taak={bewerk} onOpgeslagen={opnieuw} onSluit={() => setBewerk(null)} />
      )}
    </section>
  )
}
