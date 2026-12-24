/** Een uitvoercontext zoals Cloudflare die geeft nadat Access het verzoek heeft goedgekeurd. */
export const metLogin = {
  access: { aud: 'test-aud', getIdentity: async () => ({ email: 'test@example.invalid' }) },
  waitUntil: () => {},
  passThroughOnException: () => {},
  props: {},
} as unknown as ExecutionContext

/** Een uitvoercontext zonder Access: er is niet ingelogd, of Access staat uit. */
export const zonderLogin = {
  waitUntil: () => {},
  passThroughOnException: () => {},
  props: {},
} as unknown as ExecutionContext
