import { verwijderTaak } from '../lib/api'
import type { Taak } from '../lib/taken'

interface Props {
  taak: Taak
  /** De taak is verwijderd. */
  onVerwijderd: () => void
  onFout: (melding: string | null) => void
}

/** Vuilbakje dat de taak meteen verwijdert. Een sleep die hier begint, is geen sleepactie. */
export function VerwijderKnop({ taak, onVerwijderd, onFout }: Props) {
  async function verwijder() {
    onFout(null)
    try {
      await verwijderTaak(taak.id)
      onVerwijderd()
    } catch (err) {
      onFout(err instanceof Error ? err.message : 'Deleting failed.')
    }
  }

  return (
    <button
      type="button"
      className="vuilbak"
      draggable={false}
      aria-label={`Delete task: ${taak.titel}`}
      onClick={() => void verwijder()}
    >
      <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">
        <path
          d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
