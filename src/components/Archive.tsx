import { useTaken } from '../lib/useTaken'
import { TaakLijst } from './TaakLijst'

export function Archive() {
  const { stand, opnieuw } = useTaken('archive')
  return (
    <section aria-labelledby="archive-kop">
      <h2 id="archive-kop">Archive</h2>
      <TaakLijst
        stand={stand}
        leeg="Het archief is leeg. De lades zijn klaar voor de eerste kaart."
        onOpnieuw={opnieuw}
      />
    </section>
  )
}
