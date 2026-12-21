import { DatabaseStatus } from './components/DatabaseStatus'

export default function App() {
  return (
    <>
      <header className="kop">
        <div className="wrap">
          <p className="kicker">Scrumboard</p>
          <h1>Alle taken op één plek.</h1>
        </div>
      </header>

      <main className="wrap inhoud">
        <p>
          Hier komen de backlog, het bord en het archief. Deze app wordt gebouwd door de software
          factory: agents bouwen, een mens reviewt en merget.
        </p>
        <DatabaseStatus />
      </main>
    </>
  )
}
