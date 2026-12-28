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

## Afscherming met Cloudflare Access

Alleen ingelogde bezoekers komen erin. Er is geen eigen wachtwoord of loginscherm: Cloudflare Access
doet het inloggen, de Worker controleert daarna nog een keer (tweede slot).

### Instellen in Cloudflare

1. Zet Access aan voor de Worker `scrumboard` (Workers & Pages, de Worker, tabblad Settings, onder
   Domains & Routes Cloudflare Access inschakelen). Doe dat voor productie en voor de testlinks
   (preview URLs).
2. Maak een policy met actie Allow en alleen jouw e-mailadres. Zet het adres in Cloudflare, nooit in
   de code.
3. Zet het teamdomein en de AUD-tag van de Access-applicatie in `wrangler.jsonc`, als
   `ACCESS_TEAM_DOMAIN` en `ACCESS_AUD`, bovenaan en onder `previews`. Je vindt de AUD-tag in Zero
   Trust, bij de applicatie onder Additional settings. Het zijn geen geheimen.

### Hoe de app controleert

- Access stuurt bij elk goedgekeurd verzoek een ondertekend token mee (`Cf-Access-Jwt-Assertion`).
  `worker/access.ts` controleert de handtekening, de uitgever, de AUD-tag en de vervaltijd.
  `worker/index.ts` doet die controle voor `/mcp` en elke route onder `/api/*`, ook voor onbekende
  routes.
  Nieuwe routes zijn dus automatisch beschermd.
- Zonder geldige login (of als Access per ongeluk uit staat) geeft de API `401` en geen gegevens.
- Zijn de sleutels van Access niet op te halen, dan geeft de API `503` en geen gegevens.
- Bouw niet op `ctx.access`: Cloudflare geeft het niet door aan een Worker met static assets. Lokaal
  lijkt het wel te werken. Laat `/api/*` en `/mcp` wel in `run_worker_first` staan. De pagina's en bestanden zelf worden door Access aan de rand beschermd.
- Verloopt je sessie, dan meldt de app in het Engels dat je de pagina moet herladen om opnieuw in te
  loggen. De knop "Log out" gaat naar `/cdn-cgi/access/logout`.
- Lokaal (`npm run cf:dev`) bootst het blok `access.dev` in `wrangler.jsonc` een testgebruiker na
  (`test@example.invalid`). Dat blok geldt alleen in `wrangler dev`, nooit in productie. Haal je het
  weg, dan test je het gedrag zonder login: alles onder `/api/` geeft `401`.

### Afscherming controleren

1. Open de productie-URL in een privévenster: je moet het inlogscherm van Access zien.
2. Probeer zonder login: `curl -i https://<jouw-worker>/api/taken`. Verwacht een omleiding naar het
   inlogscherm (Access staat aan) en nooit taken.
3. Log in en controleer dat bord, backlog en archief werken. Klik op "Log out": je komt weer bij het
   inlogscherm.
4. Controleer hetzelfde op een testlink van een pull request.
5. Tweede slot testen: zet Access tijdelijk uit voor een testlink. `/api/...` moet dan `401` geven.

## Koppelen met Claude

Op `/mcp` staat een MCP-server (Streamable HTTP). Claude krijgt twee tools:

- `list_tasks`: toont taken, met een optionele filter op status.
- `add_task`: zet een taak met titel en eventueel een omschrijving in de backlog.

Claude kan via deze koppeling geen taken wijzigen, verplaatsen of verwijderen. De login loopt via
Cloudflare Access, met dezelfde controle als de API. De app heeft geen eigen OAuth-server.

### Eenmalig instellen in Cloudflare

1. Ga in het Cloudflare-dashboard naar Zero Trust, Access controls, Applications. Klik bij de
   applicatie van het scrumboard op de drie puntjes en dan op Edit.
2. Open het tabblad Advanced settings en zet Managed OAuth aan.
3. Zet bij Allowed redirect URIs exact `https://claude.ai/api/mcp/auth_callback` (Claude op het web,
   desktop en gsm).
4. Zet Allow localhost clients en Allow loopback clients aan (Claude Code).
5. Bewaar. De policy en de AUD-tag blijven dezelfde.

### Koppelen met Claude Code

```bash
claude mcp add --transport http --scope user scrumboard https://<jouw-worker>/mcp
```

Start `claude`, typ `/mcp`, kies `scrumboard` en log in via de browser.

### Koppelen met Claude op het web en de gsm

Ga op claude.ai naar Customize, Connectors, en voeg een custom connector toe met het adres
`https://<jouw-worker>/mcp`. Klik op Connect en log in. Daarna werkt hij ook op de gsm.

Let op: in juni 2026 meldden gebruikers dat deze login in de Claude-app mislukte en in Claude Code
wel werkte ([melding](https://github.com/anthropics/claude-ai-mcp/issues/410)). Probeer het daarom
eerst op een testlink.

Regels voor agents staan in [CLAUDE.md](CLAUDE.md).
