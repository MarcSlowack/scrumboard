import { useState } from 'react'
import { zetStatus } from '../lib/api'
import { BEVER_PAUZE } from '../lib/beelden'
import { useTaken } from '../lib/useTaken'
import { NieuweTaakFormulier } from './NieuweTaakFormulier'
import { TaakLijst } from './TaakLijst'

export function Backlog() {
  const { stand, opnieuw } = useTaken('backlog')
  const [actieFout, setActieFout] = useState<string | null>(null)

  async function naarToDo(id: number) {
    setActieFout(null)
    try {
      await zetStatus(id, 'toDo')
      opnieuw()
    } catch (err) {
      setActieFout(err instanceof Error ? err.message : 'Verplaatsen mislukt.')
    }
  }

  return (
    <section aria-labelledby="backlog-kop">
      <h2 id="backlog-kop">Backlog</h2>
      <NieuweTaakFormulier onAangemaakt={opnieuw} />
      {actieFout && (
        <p role="alert" className="melding-fout">
          {actieFout}
        </p>
      )}
      <TaakLijst
        stand={stand}
        leeg="De backlog is leeg. De bever wacht op een nieuwe taak."
        beeld={BEVER_PAUZE}
        onOpnieuw={opnieuw}
        acties={(taak) => (
          <button
            type="button"
            aria-label={`Naar To Do: ${taak.titel}`}
            onClick={() => naarToDo(taak.id)}
          >
            Naar To Do
          </button>
        )}
      />
    </section>
  )
}
