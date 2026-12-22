import { useState } from 'react'
import { Archive } from './components/Archive'
import { Backlog } from './components/Backlog'
import { Board } from './components/Board'
import { DatabaseStatus } from './components/DatabaseStatus'
import { Illustratie } from './components/Illustratie'
import { Navigatie } from './components/Navigatie'
import { BEVER_BORD } from './lib/beelden'
import type { Pagina } from './lib/paginas'

export default function App() {
  const [pagina, setPagina] = useState<Pagina>('backlog')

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
        <Navigatie actief={pagina} onKies={setPagina} />
      </div>

      <main className={pagina === 'board' ? 'wrap inhoud inhoud-breed' : 'wrap inhoud'}>
        {pagina === 'backlog' && <Backlog />}
        {pagina === 'board' && <Board />}
        {pagina === 'archive' && <Archive />}
        <DatabaseStatus />
      </main>
    </>
  )
}
