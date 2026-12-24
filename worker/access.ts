// Tweede slot achter Cloudflare Access. Access zelf blokkeert onbekende bezoekers aan de rand;
// hier controleert de Worker dat een API-verzoek echt door Access is goedgekeurd.
//
// Beperking: bij static assets krijgt de Worker geen `ctx.access` (de assets lopen via een interne
// router). Daarom staat `/api/*` in `run_worker_first` en controleren we alleen daar. De assets zelf
// worden door Access aan de rand beschermd.

function fout(status: number, melding: string): Response {
  return Response.json({ fout: melding }, { status })
}

/**
 * Geeft `null` als Access het verzoek heeft goedgekeurd, anders een 401-antwoord.
 * Ontbreekt `ctx.access` (Access staat uit of het verzoek kwam er niet langs), dan blijft het dicht.
 */
export function controleerAccess(ctx: Pick<ExecutionContext, 'access'>): Response | null {
  const aud = ctx.access?.aud
  if (typeof aud !== 'string' || aud === '') {
    return fout(401, 'Not signed in. Log in again to continue.')
  }
  return null
}
