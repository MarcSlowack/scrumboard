import { type FormEvent, useState } from 'react'
import { maakTaak } from '../lib/api'
import { MAX_OMSCHRIJVING, MAX_TITEL } from '../lib/taken'

interface Props {
  onAangemaakt: () => void
}

export function NieuweTaakFormulier({ onAangemaakt }: Props) {
  const [titel, setTitel] = useState('')
  const [omschrijving, setOmschrijving] = useState('')
  const [bezig, setBezig] = useState(false)
  const [fout, setFout] = useState<string | null>(null)

  async function verstuur(e: FormEvent) {
    e.preventDefault()
    if (titel.trim() === '') {
      setFout('Vul een titel in.')
      return
    }
    setBezig(true)
    setFout(null)
    try {
      await maakTaak(titel, omschrijving)
      setTitel('')
      setOmschrijving('')
      onAangemaakt()
    } catch (err) {
      setFout(err instanceof Error ? err.message : 'Toevoegen mislukt.')
    } finally {
      setBezig(false)
    }
  }

  return (
    <form className="formulier" onSubmit={verstuur} noValidate>
      <label>
        Titel
        <input
          value={titel}
          onChange={(e) => setTitel(e.target.value)}
          maxLength={MAX_TITEL}
          required
        />
      </label>
      <label>
        Omschrijving
        <textarea
          value={omschrijving}
          onChange={(e) => setOmschrijving(e.target.value)}
          maxLength={MAX_OMSCHRIJVING}
          rows={3}
        />
      </label>
      {fout && (
        <p role="alert" className="melding-fout">
          {fout}
        </p>
      )}
      <button type="submit" disabled={bezig}>
        {bezig ? 'Toevoegen…' : 'Taak toevoegen'}
      </button>
    </form>
  )
}
