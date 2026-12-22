import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { maakTaak, wijzigTaak } from '../lib/api'
import { MAX_OMSCHRIJVING, MAX_TITEL, type Taak } from '../lib/taken'

interface Props {
  /** Een bestaande taak om te bewerken. Zonder taak maakt de popup een nieuwe taak. */
  taak?: Taak
  /** De taak is aangemaakt of opgeslagen. */
  onOpgeslagen: () => void
  onSluit: () => void
}

const FOCUSBAAR = 'input, textarea, button:not(:disabled)'

/** Popup om een taak toe te voegen of te bewerken. Bij een fout blijft de popup open met de ingevulde tekst. */
export function TaakDialoog({ taak, onOpgeslagen, onSluit }: Props) {
  const [titel, setTitel] = useState(taak?.titel ?? '')
  const [omschrijving, setOmschrijving] = useState(taak?.omschrijving ?? '')
  const [bezig, setBezig] = useState(false)
  const [fout, setFout] = useState<string | null>(null)
  const dialoog = useRef<HTMLDivElement>(null)
  const titelVeld = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Zet de focus bij het sluiten terug op wat de popup opende, als dat er nog is.
    const opener = document.activeElement
    titelVeld.current?.focus()
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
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
      setFout('Enter a title.')
      return
    }
    setBezig(true)
    setFout(null)
    try {
      if (taak) await wijzigTaak(taak.id, titel, omschrijving)
      else await maakTaak(titel, omschrijving)
      onOpgeslagen()
      onSluit()
    } catch (err) {
      setFout(err instanceof Error ? err.message : 'Saving failed.')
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
        aria-labelledby="taak-dialoog-kop"
      >
        <h2 id="taak-dialoog-kop">{taak ? 'Edit task' : 'New task'}</h2>
        <form className="formulier" onSubmit={verstuur} noValidate>
          <label>
            Title
            <input
              ref={titelVeld}
              value={titel}
              onChange={(e) => setTitel(e.target.value)}
              maxLength={MAX_TITEL}
              required
            />
          </label>
          <label>
            Description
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
              {bezig ? 'Saving…' : taak ? 'Save' : 'Add task'}
            </button>
            <button type="button" onClick={onSluit}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
