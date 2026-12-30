// Vervanger voor de module `cloudflare:workers` in tests (zie `alias` in vite.config.ts).
export class WorkerEntrypoint<Env = unknown> {
  protected ctx: ExecutionContext
  protected env: Env

  constructor(ctx: ExecutionContext, env: Env) {
    this.ctx = ctx
    this.env = env
  }
}
