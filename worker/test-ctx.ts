/** Access-instellingen voor tests. */
export const accessEnv = {
  ACCESS_TEAM_DOMAIN: 'https://team.example.invalid',
  ACCESS_AUD: 'test-aud',
}

/** Een uitvoercontext zoals `wrangler dev` die geeft met het blok `access.dev`. */
export const metLogin = {
  access: { aud: 'test-aud', getIdentity: async () => ({ email: 'test@example.invalid' }) },
  waitUntil: () => {},
  passThroughOnException: () => {},
  props: {},
} as unknown as ExecutionContext

/** Een uitvoercontext zonder `ctx.access`, zoals in productie. Dan telt alleen het token. */
export const zonderLogin = {
  waitUntil: () => {},
  passThroughOnException: () => {},
  props: {},
} as unknown as ExecutionContext
