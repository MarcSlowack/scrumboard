# Scrumboard

Een scrumboard met backlog, bord en archief. Gebouwd met de software factory: agents bouwen, een
mens reviewt en merget. React + Vite + TypeScript, met een Cloudflare Worker en een D1-database.

## Starten

```bash
npm install
npm run dev
```

Met Worker en lokale database, zoals op Cloudflare:

```bash
npm run build
npm run db:migrate:local
npm run cf:dev
```

Alles controleren zoals CI dat doet:

```bash
npm run check
```

## Hoe het werkt

1. Een taak wordt een issue met `@claude` en acceptatiecriteria.
2. Claude bouwt het op een branch en zet een link "Create PR" in het issue.
3. De pull request draait CI (`npm run check`), krijgt een AI-review en een testlink van Cloudflare.
4. Marc reviewt en merget. Cloudflare draait de migraties en zet `main` live.

Regels voor agents staan in [CLAUDE.md](CLAUDE.md).

