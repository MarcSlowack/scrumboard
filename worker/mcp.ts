import { createMcpHandler, McpServer, type CallToolResult } from '@modelcontextprotocol/server'
import { z } from 'zod'
import {
  MAX_OMSCHRIJVING,
  MAX_TITEL,
  STANDAARD_STATUS,
  STATUSSEN,
  type Taak,
  type Uitkomst,
} from '../src/lib/taken.ts'
import { leesTaken, maakTaak } from './taken.ts'

// MCP-server op /mcp, zodat Claude het scrumboard kan lezen en taken aan de backlog kan toevoegen.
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

/** Zet een uitkomst om naar een antwoord voor Claude, zonder details van een databasefout te tonen. */
async function antwoord<T>(
  werk: Promise<Uitkomst<T>>,
  toon: (waarde: T) => unknown,
): Promise<CallToolResult> {
  try {
    const uitkomst = await werk
    if (!uitkomst.ok) return tekst(uitkomst.fout, true)
    return tekst(JSON.stringify(toon(uitkomst.waarde), null, 2))
  } catch (e) {
    console.error('Tool van /mcp mislukt', e)
    return tekst('The database is not reachable. Please try again.', true)
  }
}

function maakServer(db: D1Database): McpServer {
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
    ({ status }) => antwoord(leesTaken(db, status), (taken) => taken.map(toonTaak)),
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
      antwoord(
        maakTaak(db, { titel: title, omschrijving: description, status: STANDAARD_STATUS }),
        toonTaak,
      ),
  )

  return server
}

/** Behandelt /mcp via Streamable HTTP, zonder sessies: elk verzoek krijgt een eigen server. */
export function mcp(request: Request, db: D1Database): Promise<Response> {
  return createMcpHandler(() => maakServer(db)).fetch(request)
}
