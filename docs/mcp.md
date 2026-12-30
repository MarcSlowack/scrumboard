# MCP server: technical documentation

The scrumboard has an MCP server on `/mcp`. It lets Claude read the tasks and add new ones to the
backlog. It is part of the same Worker as the app. For the app itself, see
[scrumboard.md](scrumboard.md).

> A separate Worker, `scrumboard-mcp`, is being built in the repository `scrumboard_mcp` to replace this
> server. `/mcp` stays available here until the new one has been proven to work.

## Overview

| Property       | Value                                                     |
| -------------- | --------------------------------------------------------- |
| Address        | `https://<your-worker>/mcp`                               |
| Transport      | Streamable HTTP, stateless                                |
| Server name    | `scrumboard`, version `1.0.0`                             |
| Login          | Cloudflare Access with Managed OAuth                      |
| Tools          | `list_tasks`, `add_task`                                  |
| Code and tests | `worker/mcp.ts`, `worker/mcp.test.ts`                     |
| Library        | `@modelcontextprotocol/server`, with `zod` for the inputs |

Claude cannot change, move or delete tasks through this connection. That is a deliberate choice: there
are no tools for it.

## How a request works

```mermaid
sequenceDiagram
  participant C as Claude
  participant A as Cloudflare Access
  participant W as Worker
  participant D as D1 database
  C->>A: POST /mcp without a token
  A-->>C: 401 with the address of the login
  C->>A: Sign in through the browser (OAuth)
  A-->>C: Access token
  C->>A: POST /mcp with the token
  A->>W: Request with Cf-Access-Jwt-Assertion
  W->>W: Check the token (worker/access.ts)
  W->>W: Tool calls /api/taken inside the Worker
  W->>D: The API reads or adds tasks
  W-->>C: Result
```

Access handles the whole OAuth flow; the app has no OAuth server of its own. The login check in the
Worker is the same one the API uses.

The tools use the API, just like the app: `list_tasks` sends `GET /api/taken` and `add_task` sends
`POST /api/taken`. `worker/mcp.ts` has no access to the database. It only gets a function that passes a
`Request` to the API routes in `worker/index.ts`. That call stays inside the Worker, so there is no extra
network request and no second login. Validation, ordering and error messages all come from the API.

Each request gets a new server instance and there are no sessions.

## Tools

The tools use English field names. The API and the database use Dutch ones:

| Tool          | API and database |
| ------------- | ---------------- |
| `id`          | `id`             |
| `title`       | `titel`          |
| `description` | `omschrijving`   |
| `status`      | `status`         |
| `createdAt`   | `aangemaakt`     |
| `updatedAt`   | `bijgewerkt`     |

The position (`positie`) is not returned.

### `list_tasks`

Lists tasks. Marked as read-only.

| Input    | Required | Meaning                                                                        |
| -------- | -------- | ------------------------------------------------------------------------------ |
| `status` | No       | Only this status: `backlog`, `toDo`, `inProgress`, `onHold`, `done`, `archive` |

The result is a text block with a JSON array. Without a filter it contains every task, including the
archive. Tasks are sorted by position within a status. There is no paging.

### `add_task`

Adds a task at the end of the backlog. Calling it twice creates two tasks.

| Input         | Required | Meaning                      |
| ------------- | -------- | ---------------------------- |
| `title`       | Yes      | 1 to 200 characters, trimmed |
| `description` | No       | At most 5000 characters      |

There is no `status` input. If a client sends one anyway, it is ignored. The result is a text block with
the new task:

```json
{
  "id": 3,
  "title": "Via MCP",
  "description": "",
  "status": "backlog",
  "createdAt": "2026-12-29T12:34:58.581Z",
  "updatedAt": "2026-12-29T12:34:58.581Z"
}
```

The app shows the newest task first in the Backlog, so a task from Claude appears at the top there.

## Errors

A problem with the input or the database is a normal tool result with `isError: true`, so Claude can read
the message and correct itself. Problems with the request itself use an HTTP status.

| Situation                           | Response                                                      |
| ----------------------------------- | ------------------------------------------------------------- |
| Empty title                         | `isError`, "The title cannot be empty."                       |
| Unknown status or missing title     | `isError`, "Input validation error: ..."                      |
| Database unreachable                | `isError`, "The database is not reachable. Please try again." |
| Unknown tool                        | JSON-RPC error `-32602`                                       |
| Not signed in                       | HTTP 401                                                      |
| Not a `POST` request                | HTTP 405                                                      |
| `Accept` lacks one of the two types | HTTP 406, needs `application/json` and `text/event-stream`    |
| `Content-Type` is not JSON          | HTTP 415                                                      |
| Login check unavailable             | HTTP 503                                                      |

The tools pass on the message from the API (`fout`). Details of a database error go to the Worker logs,
never to Claude.

## Connecting

Managed OAuth must be on for the Access application. The dashboard steps are in the
[README](../README.md#koppelen-met-claude). These are the settings it needs:

| Setting                 | Value                                     | Needed for                       |
| ----------------------- | ----------------------------------------- | -------------------------------- |
| Managed OAuth           | On                                        | Everything                       |
| Allowed redirect URIs   | `https://claude.ai/api/mcp/auth_callback` | Claude on web, desktop and phone |
| Allow localhost clients | On                                        | Claude Code                      |
| Allow loopback clients  | On                                        | Claude Code                      |

**Claude on web, desktop and phone.** Add a custom connector on claude.ai with the address
`https://<your-worker>/mcp`, choose Connect and sign in.

**Claude Code.** Run this command, then start `claude`, type `/mcp`, choose `scrumboard` and sign in:

```bash
claude mcp add --transport http --scope user scrumboard https://<your-worker>/mcp
```

Production and preview links share one Access application, so these settings apply to both. A connector
that points to a preview link works with the test database, never with real tasks.

How long a sign-in lasts is set in Access, with Access token lifetime and Grant session duration. See the
[Cloudflare documentation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/managed-oauth/).

## Testing locally

`npm run cf:dev` simulates a signed-in user, so no login is needed:

```bash
npm run build && npm run db:migrate:local && npm run cf:dev
```

Then, in a second terminal:

```bash
curl -X POST http://localhost:8787/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_tasks","arguments":{}}}'
```

The answer arrives as a single server-sent event: a line `event: message`, then `data:` with the JSON.

## Adding or changing a tool

1. Make sure the API has a route for it: logic in `worker/taken.ts`, validation in `src/lib/taken.ts`.
2. Register the tool in `maakServer` in `worker/mcp.ts`, with an English name and description, and
   correct annotations such as `readOnlyHint` and `destructiveHint`.
3. Call the route with `vraagApi`, which also passes on errors from the API. Do not give the tool access
   to the database.
4. Add tests in `worker/mcp.test.ts`. One test checks the exact list of tools and must be updated.
5. Update this page.

A tool that changes, moves or deletes tasks widens what Claude is allowed to do. Decide that in the issue
first.

## Troubleshooting

| Symptom                              | Likely cause and next step                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| Connecting shows a redirect error    | The redirect address in Access does not match exactly. Check the table above.  |
| The login never starts               | Managed OAuth is off, so Access sends a login page that Claude cannot use.     |
| 401 after a successful login         | The AUD tag in `wrangler.jsonc` does not match the Access application.         |
| `/mcp` returns a web page            | The address has a trailing slash or `/mcp` is missing from `run_worker_first`. |
| Claude sees other tasks than the app | The connector points to a preview link and its test database.                  |
| A new task is missing in the app     | The app does not refresh by itself. Reload the page.                           |
