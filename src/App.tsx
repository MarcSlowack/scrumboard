import { useState } from 'react'
import { Archive } from './components/Archive'
import { Backlog } from './components/Backlog'
import { Board } from './components/Board'
import { Illustratie } from './components/Illustratie'
import { Navigatie } from './components/Navigatie'
import { zetStatus } from './lib/api'
import { BEVER_BORD } from './lib/beelden'
import type { Pagina } from './lib/paginas'

export default function App() {
  const [pagina, setPagina] = useState<Pagina>('backlog')
  const [sleepId, setSleepId] = useState<number | null>(null)
  const [ververs, setVerververs] = useState(0)
  const [sleepFout, setSleepFout] = useState<string | null>(null)

  /** Een taak uit de backlog is op de tab Board losgelaten: hij gaat onderaan To Do. */
  async function laatLosOpBoard() {
    const id = sleepId
    setSleepId(null)
    if (id === null) return
    setSleepFout(null)
    try {
      await zetStatus(id, 'toDo')
    } catch (err) {
      setSleepFout(err instanceof Error ? err.message : 'Verplaatsen mislukt.')
    } finally {
      setVerververs((n) => n + 1)
    }
  }

  return (
    <>
      <header className="kop">
        <div className="wrap kop-inhoud">
          <div>
            <p className="kicker">Scrumboard</p>
            <h1>Alle taken op één plek.</h1>
          </div>
          <Illustratie beeld={BEVER_BORD} className="kop-beeld" />
        </div>
      </header>

      <div className="wrap">
        <Navigatie
          actief={pagina}
          onKies={setPagina}
          sleept={sleepId !== null}
          onLaatLosOpBoard={laatLosOpBoard}
        />
      </div>

      <main className={pagina === 'board' ? 'wrap inhoud inhoud-breed' : 'wrap inhoud'}>
        {sleepFout && (
          <p role="alert" className="melding-fout">
            {sleepFout}
          </p>
        )}
        {pagina === 'backlog' && <Backlog onSleep={setSleepId} ververs={ververs} />}
        {pagina === 'board' && <Board />}
        {pagina === 'archive' && <Archive />}
      </main>
    </>
  )
}
