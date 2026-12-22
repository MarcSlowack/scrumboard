import { useState } from 'react'
import { BEVER_ARCHIEF } from '../lib/beelden'
import type { Taak } from '../lib/taken'
import { useTaken } from '../lib/useTaken'
import { TaakDialoog } from './TaakDialoog'
import { TaakLijst } from './TaakLijst'
import { VerwijderKnop } from './VerwijderKnop'

export function Archive() {
  const { stand, opnieuw } = useTaken('archive')
  const [actieFout, setActieFout] = useState<string | null>(null)
  const [bewerk, setBewerk] = useState<Taak | null>(null)
  return (
    <section aria-labelledby="archive-kop">
      <h2 id="archive-kop">Archive</h2>
      {actieFout && (
        <p role="alert" className="melding-fout">
          {actieFout}
        </p>
      )}
      <TaakLijst
        stand={stand}
        leeg="The archive is empty. The drawers are ready for the first card."
        beeld={BEVER_ARCHIEF}
        onOpnieuw={opnieuw}
        onBewerk={setBewerk}
        titelActie={(taak) => (
          <VerwijderKnop taak={taak} onVerwijderd={opnieuw} onFout={setActieFout} />
        )}
      />
      {bewerk && (
        <TaakDialoog taak={bewerk} onOpgeslagen={opnieuw} onSluit={() => setBewerk(null)} />
      )}
    </section>
  )
}
