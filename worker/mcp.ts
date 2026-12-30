import { createMcpHandler, McpServer, type CallToolResult } from '@modelcontextprotocol/server'
import { z } from 'zod'
import {
  MAX_OMSCHRIJVING,
  MAX_TITEL,
  STANDAARD_STATUS,
  STATUSSEN,
  type Taak,
} from '../src/lib/taken.ts'

// MCP-server op /mcp, zodat Claude het scrumboard kan lezen en taken aan de backlog kan toevoegen.
// De tools gebruiken de API onder /api/taken, net als de app, en kennen de database niet.
// De login is al gecontroleerd in worker/index.ts. Er zijn bewust geen tools om taken te wijzigen,
// te verplaatsen of te verwijderen.

function toonTaak(taak: Taak) {
  return {
    id: taak.id,
    title: taak.titel,
    description: taak.omschrijving,
    status: taak.status,
    createdAt: taak.aangemaakt,
    updatedAt: taak.bijgewerkt,
  }
}

const tekst = (text: string, isError = false): CallToolResult => ({
  content: [{ type: 'text', text }],
  isError,
})

/** Stuurt een verzoek naar de API en geeft het antwoord. */
export type Api = (request: Request) => Promise<Response>

/** Roept de API aan en zet het antwoord, ook een `{ "fout": "..." }`, om naar een antwoord voor Claude. */
async function vraagApi<T>(
  api: Api,
  request: Request,
  toon: (waarde: T) => unknown,
): Promise<CallToolResult> {
  try {
    const res = await api(request)
    if (!res.ok) return tekst(((await res.json()) as { fout: string }).fout, true)
    return tekst(JSON.stringify(toon((await res.json()) as T), null, 2))
  } catch (e) {
    console.error('Tool van /mcp mislukt', e)
    return tekst('Something went wrong. Please try again.', true)
  }
}

function maakServer(api: Api, basis: string): McpServer {
  const server = new McpServer({ name: 'scrumboard', version: '1.0.0' })

  server.registerTool(
    'list_tasks',
    {
      title: 'List tasks',
      description:
        'List the tasks on the scrumboard, optionally only those with one status. ' +
        'Backlog and archive are lists; toDo, inProgress, onHold and done are the columns of the board.',
      inputSchema: z.object({
        status: z.enum(STATUSSEN).optional().describe('Only return tasks with this status.'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ status }) => {
      const url = new URL('/api/taken', basis)
      if (status) url.searchParams.set('status', status)
      return vraagApi<Taak[]>(api, new Request(url), (taken) => taken.map(toonTaak))
    },
  )

  server.registerTool(
    'add_task',
    {
      title: 'Add task',
      description: 'Add a new task to the backlog of the scrumboard. New tasks always start there.',
      inputSchema: z.object({
        title: z.string().describe(`Short title, at most ${MAX_TITEL} characters.`),
        description: z
          .string()
          .optional()
          .describe(`Optional details, at most ${MAX_OMSCHRIJVING} characters.`),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    ({ title, description }) =>
      vraagApi<Taak>(
        api,
        new Request(new URL('/api/taken', basis), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            titel: title,
            omschrijving: description,
            status: STANDAARD_STATUS,
          }),
        }),
        toonTaak,
      ),
  )

  return server
}

/** Behandelt /mcp via Streamable HTTP, zonder sessies: elk verzoek krijgt een eigen server. */
export function mcp(request: Request, api: Api): Promise<Response> {
  return createMcpHandler(() => maakServer(api, request.url)).fetch(request)
}
