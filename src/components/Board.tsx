import { useCallback, useEffect, useState, type DragEvent } from 'react'
import { haalAlleTaken, zetStatus } from '../lib/api'
import {
  BORD_STATUSSEN,
  LEEG_TEKSTEN,
  STATUS_NAMEN,
  groepeer,
  verplaats,
  wijzigingen,
  type BordStatus,
  type Kolommen,
} from '../lib/bord'
import type { Taak } from '../lib/taken'

type Stand = { soort: 'laden' } | { soort: 'fout'; melding: string } | { soort: 'klaar' }

const foutTekst = (e: unknown, standaard: string) => (e instanceof Error ? e.message : standaard)

export function Board() {
  const [stand, setStand] = useState<Stand>({ soort: 'laden' })
  const [kolommen, setKolommen] = useState<Kolommen>(() => groepeer([]))
  const [actieFout, setActieFout] = useState<string | null>(null)
  const [bezig, setBezig] = useState(false)
  const [sleepId, setSleepId] = useState<number | null>(null)
  const [poging, setPoging] = useState(0)

  useEffect(() => {
    let actief = true
    haalAlleTaken()
      .then((taken) => {
        if (!actief) return
        setKolommen(groepeer(taken))
        setStand({ soort: 'klaar' })
      })
      .catch((e: unknown) => {
        if (actief) setStand({ soort: 'fout', melding: foutTekst(e, 'Laden mislukt.') })
      })
    return () => {
      actief = false
    }
  }, [poging])

  const opnieuw = useCallback(() => {
    setStand({ soort: 'laden' })
    setPoging((p) => p + 1)
  }, [])

  /** Toont de nieuwe plek meteen en slaat die op. Bij een fout laden we het bord opnieuw. */
  async function zet(id: number, naar: BordStatus, index: number) {
    if (bezig) return
    const nieuw = verplaats(kolommen, id, naar, index)
    const lijst = wijzigingen(kolommen, nieuw)
    if (lijst.length === 0) return
    setActieFout(null)
    setKolommen(nieuw)
    setBezig(true)
    try {
      for (const w of lijst) await zetStatus(w.id, w.status, w.positie)
    } catch (e) {
      setActieFout(foutTekst(e, 'Opslaan mislukt.'))
      opnieuw()
    } finally {
      setBezig(false)
    }
  }

  async function naarStatus(taak: Taak, status: 'archive' | 'backlog') {
    if (bezig) return
    setActieFout(null)
    setBezig(true)
    try {
      await zetStatus(taak.id, status)
      opnieuw()
    } catch (e) {
      setActieFout(foutTekst(e, 'Verplaatsen mislukt.'))
    } finally {
      setBezig(false)
    }
  }

  function laatLosOp(e: DragEvent, naar: BordStatus, index: number) {
    e.preventDefault()
    e.stopPropagation()
    const id = sleepId
    setSleepId(null)
    if (id !== null) void zet(id, naar, index)
  }

  return (
    <section aria-labelledby="board-kop">
      <h2 id="board-kop">Board</h2>
      {actieFout && (
        <p role="alert" className="melding-fout">
          {actieFout}
        </p>
      )}
      {stand.soort === 'laden' && <p role="status">Taken laden…</p>}
      {stand.soort === 'fout' && (
        <div role="alert" className="melding melding-fout">
          <p>{stand.melding}</p>
          <button type="button" onClick={opnieuw}>
            Opnieuw proberen
          </button>
        </div>
      )}
      {stand.soort === 'klaar' && (
        <div className="bord">
          {BORD_STATUSSEN.map((status) => {
            const taken = kolommen[status]
            const kopId = `kolom-${status}`
            return (
              <section
                key={status}
                className={`kolom kolom-${status}`}
                aria-labelledby={kopId}
                onDragOver={(e) => sleepId !== null && e.preventDefault()}
                onDrop={(e) => laatLosOp(e, status, taken.length)}
              >
                <h3 id={kopId}>
                  {STATUS_NAMEN[status]} <span className="aantal">({taken.length})</span>
                </h3>
                {taken.length === 0 && <p className="leeg">{LEEG_TEKSTEN[status]}</p>}
                <ul className="taken">
                  {taken.map((taak, index) => (
                    <li
                      key={taak.id}
                      className={sleepId === taak.id ? 'taak slepen' : 'taak'}
                      draggable={!bezig}
                      onDragStart={(e) => {
                        setSleepId(taak.id)
                        const dt: DataTransfer | undefined = e.dataTransfer
                        if (dt) {
                          dt.effectAllowed = 'move'
                          dt.setData('text/plain', String(taak.id))
                        }
                      }}
                      onDragEnd={() => setSleepId(null)}
                      onDragOver={(e) => sleepId !== null && e.preventDefault()}
                      onDrop={(e) => laatLosOp(e, status, index)}
                    >
                      <h4>{taak.titel}</h4>
                      {taak.omschrijving !== '' && <p>{taak.omschrijving}</p>}
                      <label className="statuskeuze">
                        <span>Status van {taak.titel}</span>
                        <select
                          value={status}
                          disabled={bezig}
                          onChange={(e) => {
                            const naar = BORD_STATUSSEN.find((s) => s === e.target.value)
                            if (naar) void zet(taak.id, naar, kolommen[naar].length)
                          }}
                        >
                          {BORD_STATUSSEN.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_NAMEN[s]}
                            </option>
                          ))}
                        </select>
                      </label>
                      {status === 'toDo' && (
                        <button
                          type="button"
                          disabled={bezig}
                          aria-label={`Terug naar backlog: ${taak.titel}`}
                          onClick={() => naarStatus(taak, 'backlog')}
                        >
                          Terug naar backlog
                        </button>
                      )}
                      {status === 'done' && (
                        <button
                          type="button"
                          disabled={bezig}
                          aria-label={`Archiveer: ${taak.titel}`}
                          onClick={() => naarStatus(taak, 'archive')}
                        >
                          Archiveer
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}
