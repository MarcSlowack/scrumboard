import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose'

// Tweede slot achter Cloudflare Access. Access zelf blokkeert onbekende bezoekers aan de rand;
// hier controleert de Worker dat een API-verzoek echt door Access is goedgekeurd.
//
// Access stuurt bij elk goedgekeurd verzoek een ondertekend token mee in `Cf-Access-Jwt-Assertion`.
// `ctx.access` is in productie niet bruikbaar: Cloudflare geeft het niet door aan een Worker met
// static assets. `wrangler dev` vult het wel (blok `access.dev`), dus lokaal werken we daarmee.

export interface AccessEnv {
  /** Het teamdomein van Zero Trust, met https:// en zonder slash op het einde. */
  ACCESS_TEAM_DOMAIN: string
  /** De AUD-tag van de Access-applicatie. */
  ACCESS_AUD: string
}

const TOKEN_HEADER = 'Cf-Access-Jwt-Assertion'

function fout(status: number, melding: string): Response {
  return Response.json({ fout: melding }, { status })
}

const nietIngelogd = () => fout(401, 'Not signed in. Log in again to continue.')

// De publieke sleutels van Access. jose bewaart ze en haalt ze opnieuw op als Access ze vervangt.
const sleutelsPerTeam = new Map<string, JWTVerifyGetKey>()

function haalSleutels(teamDomein: string): JWTVerifyGetKey {
  let sleutels = sleutelsPerTeam.get(teamDomein)
  if (!sleutels) {
    sleutels = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', teamDomein))
    sleutelsPerTeam.set(teamDomein, sleutels)
  }
  return sleutels
}

/** Ligt de fout bij het token zelf, en niet bij het ophalen van de sleutels? */
function isOngeldigToken(e: unknown): boolean {
  return (
    e instanceof errors.JWTClaimValidationFailed ||
    e instanceof errors.JWTExpired ||
    e instanceof errors.JWTInvalid ||
    e instanceof errors.JWSInvalid ||
    e instanceof errors.JWSSignatureVerificationFailed ||
    e instanceof errors.JOSEAlgNotAllowed ||
    e instanceof errors.JOSENotSupported ||
    e instanceof errors.JWKSNoMatchingKey
  )
}

/**
 * Geeft `null` als Access het verzoek heeft goedgekeurd, anders een foutantwoord. Bij twijfel blijft
 * het dicht: zonder geldig token een 401, en een 503 als de sleutels van Access niet op te halen zijn.
 */
export async function controleerAccess(
  request: Request,
  env: AccessEnv,
  ctx: Pick<ExecutionContext, 'access'>,
): Promise<Response | null> {
  if (!env.ACCESS_AUD || !env.ACCESS_TEAM_DOMAIN) {
    console.error('ACCESS_AUD of ACCESS_TEAM_DOMAIN ontbreekt')
    return fout(503, 'The login check is not configured.')
  }
  if (ctx.access?.aud === env.ACCESS_AUD) return null

  const token = request.headers.get(TOKEN_HEADER)
  if (!token) return nietIngelogd()
  try {
    await jwtVerify(token, haalSleutels(env.ACCESS_TEAM_DOMAIN), {
      issuer: env.ACCESS_TEAM_DOMAIN,
      audience: env.ACCESS_AUD,
      algorithms: ['RS256'],
      requiredClaims: ['exp'],
    })
    return null
  } catch (e) {
    if (isOngeldigToken(e)) return nietIngelogd()
    console.error('Access-sleutels niet bereikbaar', e)
    return fout(503, 'The login check is not available. Please try again.')
  }
}
