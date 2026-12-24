import { useState } from 'react'
import { Archive } from './components/Archive'
import { Backlog } from './components/Backlog'
import { Board } from './components/Board'
import { Illustratie } from './components/Illustratie'
import { Navigatie } from './components/Navigatie'
import { zetStatus } from './lib/api'
import { BEVER_BORD } from './lib/beelden'
import { tabDoel, type Pagina, type Sleep } from './lib/paginas'
import type { Status } from './lib/taken'

export default function App() {
  const [pagina, setPagina] = useState<Pagina>('backlog')
  const [sleep, setSleep] = useState<Sleep | null>(null)
  const [toetsTab, setToetsTab] = useState(false)
  const [ververs, setVerververs] = useState(0)
  const [sleepFout, setSleepFout] = useState<string | null>(null)

  const doel = sleep ? (tabDoel(sleep.van)?.pagina ?? null) : null

  /** Zet een taak op de status die bij zijn tab hoort en laat de lijsten opnieuw laden. */
  async function naarTab(id: number, van: Status) {
    const bestemming = tabDoel(van)
    setSleep(null)
    setToetsTab(false)
    if (!bestemming) return
    setSleepFout(null)
    try {
      await zetStatus(id, bestemming.status)
    } catch (err) {
      setSleepFout(err instanceof Error ? err.message : 'Moving failed.')
    } finally {
      setVerververs((n) => n + 1)
    }
  }

  /** Een taak is met de muis op een tab losgelaten. Alleen de toegelaten tab doet iets. */
  function laatLosOpTab(tab: Pagina) {
    if (sleep && tabDoel(sleep.van)?.pagina === tab) void naarTab(sleep.id, sleep.van)
    else setSleep(null)
  }

  function wijzigSleep(nieuw: Sleep | null) {
    setSleep(nieuw)
    if (!nieuw) setToetsTab(false)
  }

  const slepen = { onSleep: wijzigSleep, onToetsTab: setToetsTab, onNaarTab: naarTab, ververs }

  return (
    <>
      <header className="kop">
        <div className="wrap kop-inhoud">
          <div>
            <p className="kicker">Scrumboard</p>
            <h1>Beaver@Work</h1>
            {/* Access zelf meldt je af en stuurt je terug naar het inlogscherm. */}
            <a className="uitloggen" href="/cdn-cgi/access/logout">
              Log out
            </a>
          </div>
          <Illustratie beeld={BEVER_BORD} className="kop-beeld" />
        </div>
      </header>

      <div className="wrap">
        <Navigatie
          actief={pagina}
          onKies={setPagina}
          doel={doel}
          sleept={sleep !== null || toetsTab}
          gekozen={toetsTab}
          onLaatLos={laatLosOpTab}
        />
      </div>

      <main
        className={[
          'wrap inhoud',
          pagina === 'board' && 'inhoud-breed',
          (sleep || toetsTab) && 'sleept',
          `pagina-${pagina}`,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {sleepFout && (
          <p role="alert" className="melding-fout">
            {sleepFout}
          </p>
        )}
        {pagina === 'backlog' && <Backlog {...slepen} />}
        {pagina === 'board' && <Board {...slepen} />}
        {pagina === 'archive' && <Archive />}
      </main>
    </>
  )
}
