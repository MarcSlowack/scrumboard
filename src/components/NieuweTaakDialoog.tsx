import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { maakTaak } from '../lib/api'
import { MAX_OMSCHRIJVING, MAX_TITEL } from '../lib/taken'

interface Props {
  onAangemaakt: () => void
  onSluit: () => void
}

const FOCUSBAAR = 'input, textarea, button:not(:disabled)'

/** Popup om een taak toe te voegen. Bij een fout blijft de popup open met de ingevulde tekst. */
export function NieuweTaakDialoog({ onAangemaakt, onSluit }: Props) {
  const [titel, setTitel] = useState('')
  const [omschrijving, setOmschrijving] = useState('')
  const [bezig, setBezig] = useState(false)
  const [fout, setFout] = useState<string | null>(null)
  const dialoog = useRef<HTMLDivElement>(null)
  const titelVeld = useRef<HTMLInputElement>(null)

  useEffect(() => {
    titelVeld.current?.focus()
  }, [])

  function toets(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onSluit()
      return
    }
    if (e.key !== 'Tab' || !dialoog.current) return
    // Houd het toetsenbord binnen de popup.
    const velden = dialoog.current.querySelectorAll<HTMLElement>(FOCUSBAAR)
    const eerste = velden[0]
    const laatste = velden[velden.length - 1]
    if (e.shiftKey && document.activeElement === eerste) {
      e.preventDefault()
      laatste?.focus()
    } else if (!e.shiftKey && document.activeElement === laatste) {
      e.preventDefault()
      eerste?.focus()
    }
  }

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
      onAangemaakt()
      onSluit()
    } catch (err) {
      setFout(err instanceof Error ? err.message : 'Toevoegen mislukt.')
      setBezig(false)
    }
  }

  return (
    <div className="popup-achtergrond" onKeyDown={toets}>
      <div
        ref={dialoog}
        className="popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nieuwe-taak-kop"
      >
        <h2 id="nieuwe-taak-kop">Nieuwe taak</h2>
        <form className="formulier" onSubmit={verstuur} noValidate>
          <label>
            Titel
            <input
              ref={titelVeld}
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
          <div className="popup-knoppen">
            <button type="submit" disabled={bezig}>
              {bezig ? 'Toevoegen…' : 'Taak toevoegen'}
            </button>
            <button type="button" onClick={onSluit}>
              Annuleren
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
