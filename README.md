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
  `worker/index.ts` doet die controle voor elke route onder `/api/*`, ook voor onbekende
  routes.
  Nieuwe routes zijn dus automatisch beschermd.
- Zonder geldige login (of als Access per ongeluk uit staat) geeft de API `401` en geen gegevens.
- Zijn de sleutels van Access niet op te halen, dan geeft de API `503` en geen gegevens.
- Bouw niet op `ctx.access`: Cloudflare geeft het niet door aan een Worker met static assets. Lokaal
  lijkt het wel te werken. Laat `/api/*` wel in `run_worker_first` staan. De pagina's en bestanden zelf worden door Access aan de rand beschermd.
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

Claude leest het scrumboard en voegt taken toe via een aparte Worker, `scrumboard-mcp`. De code en de
stappen om te koppelen staan in de repo
[scrumboard_mcp](https://github.com/MarcSlowack/scrumboard_mcp).

## Technische documentatie

In het Engels: [docs/scrumboard.md](docs/scrumboard.md). Regels voor agents staan in
[CLAUDE.md](CLAUDE.md).
