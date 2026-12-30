# Scrumboard: technical documentation

How the scrumboard app works: architecture, data model, API, frontend, security and delivery. The
connection with Claude is a separate Worker, in the repository
[scrumboard_mcp](https://github.com/MarcSlowack/scrumboard_mcp). Setup steps for Cloudflare Access are in the
[README](../README.md), the visual style is in [huisstijl.md](huisstijl.md).

## Overview

The app is a single Cloudflare Worker. It serves the React app as static files and a JSON API
under `/api/*`. Tasks are stored in a Cloudflare D1 database (SQLite).

```mermaid
flowchart LR
  B[Browser] --> A[Cloudflare Access]
  C[Claude] --> M[Worker scrumboard-mcp]
  A -->|pages and files| S[Static assets, dist/]
  A -->|/api/*| W[Worker, worker/index.ts]
  W --> L[Login check, worker/access.ts]
  L --> T[Tasks API, worker/taken.ts]
  M -->|service binding, McpToegang| T
  T --> D[(D1 database)]
```

| Part     | Technology                               | Location      |
| -------- | ---------------------------------------- | ------------- |
| Frontend | React 19, TypeScript, Vite               | `src/`        |
| Backend  | Cloudflare Worker                        | `worker/`     |
| Database | Cloudflare D1, binding `DB`              | `migrations/` |
| Login    | Cloudflare Access, token check with jose | `worker/`     |
| Tests    | Vitest, Testing Library                  | `*.test.ts*`  |

Validation, types and limits live in `src/lib/taken.ts`. The frontend and the API both
import that file, so a rule only needs to change in one place. The repository `scrumboard_mcp` has its own
copy of the statuses and limits, in `src/scrumboard.ts`.

## Request routing

`run_worker_first` in `wrangler.jsonc` sends `/api/*` to the Worker. Cloudflare answers all
other paths from `dist/`; an unknown path returns `index.html`.

| Path                                 | Handled by        | Login check in the Worker |
| ------------------------------------ | ----------------- | ------------------------- |
| `/api/taken` and everything under it | `worker/taken.ts` | Yes                       |
| `/api/gezondheid`                    | `worker/index.ts` | Yes                       |
| `/api/docs`, `/api/openapi.json`     | `worker/index.ts` | Yes                       |
| Any other `/api/...`                 | 404 as JSON       | Yes                       |
| Everything else                      | Static assets     | No, only Access itself    |

The login check runs before routing, so a new route under `/api/` is protected automatically.

There is one more way in, without a public address: the named entrypoint `McpToegang` in
`worker/index.ts`. The separate Worker `scrumboard-mcp` calls it through a
[service binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/#named-entrypoints).
It only accepts `GET` and `POST` on `/api/taken`. Its name and these two routes are a contract with the
repository `scrumboard_mcp`: change them on both sides.

## Data model

The table `tasks` is created in `migrations/0002_taken.sql`. Column names are Dutch.

| Column         | Type    | Meaning                                                |
| -------------- | ------- | ------------------------------------------------------ |
| `id`           | INTEGER | Primary key, increases automatically                   |
| `titel`        | TEXT    | Title, required, 1 to 200 characters after trimming    |
| `omschrijving` | TEXT    | Description, at most 5000 characters, empty by default |
| `status`       | TEXT    | One of the six statuses below, `backlog` by default    |
| `positie`      | INTEGER | Order within a status, lowest first                    |
| `aangemaakt`   | TEXT    | Creation time, UTC, ISO 8601 with milliseconds         |
| `bijgewerkt`   | TEXT    | Time of the last change, same format                   |

The database itself enforces a non-empty title and a valid status. The maximum lengths are only
enforced in `src/lib/taken.ts`. The index `tasks_status_positie` covers `(status, positie)`.

| Status       | Shown as    | Where           |
| ------------ | ----------- | --------------- |
| `backlog`    | Backlog     | List            |
| `toDo`       | To Do       | Column on Board |
| `inProgress` | In Progress | Column on Board |
| `onHold`     | On Hold     | Column on Board |
| `done`       | Done        | Column on Board |
| `archive`    | Archive     | List            |

The other table, `app_info`, was created by the first migration. The app does not use it.

## API

Requests and responses are JSON. Errors look like `{ "fout": "..." }`: the key is Dutch, the message is
English. There is no route to read one single task.

| Method and path               | Body                                  | Success                 |
| ----------------------------- | ------------------------------------- | ----------------------- |
| `GET /api/taken`              |                                       | 200, all tasks          |
| `GET /api/taken?status=toDo`  |                                       | 200, tasks in a status  |
| `POST /api/taken`             | `titel`, `omschrijving?`, `status?`   | 201, the new task       |
| `PATCH /api/taken/:id`        | `titel?`, `omschrijving?`, `positie?` | 200, the changed task   |
| `PATCH /api/taken/:id/status` | `status`, `positie?`                  | 200, the changed task   |
| `DELETE /api/taken/:id`       |                                       | 204, no content         |
| `GET /api/gezondheid`         |                                       | 200, database reachable |

**API documentation.** `/api/docs` shows these routes in Swagger UI, where "Try it out" sends real
requests: on the live app it changes real tasks. The page reads the OpenAPI description from
`/api/openapi.json`, which is written by hand in `src/lib/openapi.ts`. Update it when a route changes;
`worker/openapi.test.ts` compares its paths, methods and task fields with the real API, but cannot notice
a completely new path. The page is a separate Vite entry (`api-docs.html`), so Swagger UI is not part of
the app itself.

A task in a response:

```json
{
  "id": 1,
  "titel": "Brood",
  "omschrijving": "Volkoren",
  "status": "backlog",
  "positie": 0,
  "aangemaakt": "2026-12-29T12:34:58.316Z",
  "bijgewerkt": "2026-12-29T12:34:58.316Z"
}
```

Behaviour that is not obvious from the table:

- A new task, or a task that changes status without `positie`, goes to the bottom of that status.
- `PATCH /api/taken/:id` rejects a `status` field and an empty change. Status has its own route.
- Setting `positie` changes only that task. The API does not shift other tasks; the Board does that by
  sending every changed position.
- The API accepts any change of status. The rules about which moves are allowed exist only in the
  frontend.
- Unknown fields are ignored. Deleting is permanent.

| Status code | When                                             |
| ----------- | ------------------------------------------------ |
| 400         | Invalid JSON, invalid value or nothing to change |
| 401         | No valid login                                   |
| 404         | Unknown route or task                            |
| 405         | Method not allowed on this route                 |
| 503         | Login check or database unavailable              |

## Frontend

`src/App.tsx` switches between three pages, Backlog, Board and Archive. There is no router: the URL
does not change, and the app always opens on Backlog.

| File                             | Responsibility                                               |
| -------------------------------- | ------------------------------------------------------------ |
| `src/components/Backlog.tsx`     | Backlog list, new task, move to To Do                        |
| `src/components/Board.tsx`       | Four columns, drag and drop, keyboard control                |
| `src/components/Archive.tsx`     | Archived tasks                                               |
| `src/components/TaakDialoog.tsx` | Popup to add or edit a task                                  |
| `src/lib/api.ts`                 | All calls to the API, including the expired session message  |
| `src/lib/bord.ts`                | Pure functions to group, move and compare tasks on the Board |
| `src/lib/paginas.ts`             | Pages, and which tab accepts which task                      |
| `src/lib/useTaken.ts`            | Hook that loads one list                                     |

**Moving tasks.** On the Board, tasks move freely between the four columns. Between pages, only these
moves exist (`tabDoel` in `src/lib/paginas.ts`):

| From    | To the tab | New status |
| ------- | ---------- | ---------- |
| Backlog | Board      | `toDo`     |
| To Do   | Backlog    | `backlog`  |
| Done    | Archive    | `archive`  |

A task in the Archive can be edited or deleted, but not moved back. Deleting is possible from Backlog
and Archive, not from the Board, and happens at once without confirmation.

**Saving a move.** The Board shows the new order immediately, then sends one request for each task whose
status or position changed. If a request fails, it shows the error and reloads the Board.

**Order.** The Board sorts by `positie`. Backlog and Archive show the newest task first.

**Keyboard.** Enter opens a task. On Backlog and Board, space picks it up, the arrow keys choose a place
or tab, space drops it and Escape cancels. Moves are announced to screen readers.

## Security

There are two locks:

1. **Cloudflare Access** stops visitors who are not signed in, before they reach the app. It covers
   production and the preview links.
2. **The Worker** checks every request to `/api/*` again, in `worker/access.ts`.

Access adds a signed token to each approved request, in the header `Cf-Access-Jwt-Assertion`. The Worker
verifies the RS256 signature against the public keys of the Access team, and also the issuer, the
audience (AUD tag) and the expiry time.

- No token or an invalid token gives 401. If the keys cannot be fetched or the settings are missing, the
  answer is 503. In every case the database is not touched.
- `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are in `wrangler.jsonc`, at the top level and under `previews`.
  They are not secrets. A recreated Access application has a new AUD tag, which must be updated in both
  places and in `access.dev`.
- The entrypoint `McpToegang` has no login check of its own. Only Workers in the same Cloudflare account
  that declare a binding can reach it, and `scrumboard-mcp` checks the login on every request.
- Do not rely on `ctx.access`. Cloudflare does not pass it to a Worker with static assets. It does work
  in `wrangler dev`, where the `access.dev` block simulates a signed-in user.
- All SQL uses prepared statements, with values passed through `.bind()`.
- The app has no roles or owners. Everyone the Access policy allows can see and change all tasks.

## Local development

Node.js 22 or newer is required.

| Command                                                       | Result                                          |
| ------------------------------------------------------------- | ----------------------------------------------- |
| `npm run dev`                                                 | Frontend only, without API or database          |
| `npm run build && npm run db:migrate:local && npm run cf:dev` | Full app with a local database and test login   |
| `npm run check`                                               | Formatting, lint, types, tests and build, as CI |

The Worker tests use an in-memory SQLite database with the real migrations (`worker/test-db.ts`).

## Delivery

1. A pull request runs `npm run check` in GitHub Actions and gets an advisory review by Claude.
2. Cloudflare Workers Builds runs `npm run deploy:preview` and posts a preview link.
3. Marc merges. Workers Builds then runs `npm run deploy` for `main`.

Both deploy commands apply new migrations first. Never run them by hand.

| Environment | Database             | Configuration                                                       |
| ----------- | -------------------- | ------------------------------------------------------------------- |
| Production  | `scrumboard`         | `d1_databases` in `wrangler.jsonc`                                  |
| Preview     | `scrumboard-preview` | `previews` in `wrangler.jsonc`, `wrangler.preview-migrations.jsonc` |
| Local       | Local file           | `.wrangler/`, created by Wrangler                                   |

All preview links share one database, so a migration from an open pull request affects the others too.
For a schema change, add a new numbered file in `migrations/` and never edit one that has already run.

## Known limitations

- The app does not refresh by itself. A task added by Claude or in another window appears after a reload
  or after switching tabs.
- A move on the Board is not one transaction. If the connection drops halfway, some positions can be
  saved and others not.

## Troubleshooting

| Symptom                                         | Likely cause and next step                                                  |
| ----------------------------------------------- | --------------------------------------------------------------------------- |
| "Your session has expired"                      | Reload and sign in. If it stays, compare the AUD tag with `wrangler.jsonc`. |
| "The login check is not configured."            | `ACCESS_AUD` or `ACCESS_TEAM_DOMAIN` is missing for this environment.       |
| "The login check is not available."             | The Worker could not fetch the Access keys. Try again, then check the logs. |
| `no such table: tasks` in the terminal, locally | The local database is empty. Run `npm run db:migrate:local`.                |
| Tasks do not load with `npm run dev`            | Expected: there is no API. Use `npm run cf:dev`.                            |
