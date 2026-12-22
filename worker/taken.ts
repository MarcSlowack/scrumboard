// API voor taken onder /api/taken. Alle invoer wordt gevalideerd in src/lib/taken.ts.
import {
  leesNieuweTaak,
  leesStatus,
  leesStatusWijziging,
  leesWijziging,
  type Taak,
} from '../src/lib/taken.ts'

const KOLOMMEN = 'id, titel, omschrijving, status, positie, aangemaakt, bijgewerkt'
const NU = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"

function fout(status: number, melding: string): Response {
  return Response.json({ fout: melding }, { status })
}

async function leesJson(request: Request): Promise<{ body: unknown } | Response> {
  try {
    return { body: await request.json() }
  } catch {
    return fout(400, 'De aanvraag bevat geen geldige JSON.')
  }
}

async function haalTaak(db: D1Database, id: number): Promise<Taak | null> {
  return db.prepare(`SELECT ${KOLOMMEN} FROM tasks WHERE id = ?`).bind(id).first<Taak>()
}

function volgendePositie(db: D1Database, status: string): Promise<number> {
  return db
    .prepare('SELECT COALESCE(MAX(positie) + 1, 0) AS volgende FROM tasks WHERE status = ?')
    .bind(status)
    .first<{ volgende: number }>()
    .then((rij) => rij?.volgende ?? 0)
}

async function lijst(db: D1Database, url: URL): Promise<Response> {
  const filter = url.searchParams.get('status')
  if (filter !== null) {
    const status = leesStatus(filter)
    if (!status.ok) return fout(400, status.fout)
    const { results } = await db
      .prepare(`SELECT ${KOLOMMEN} FROM tasks WHERE status = ? ORDER BY positie, id`)
      .bind(status.waarde)
      .all<Taak>()
    return Response.json(results)
  }
  const { results } = await db
    .prepare(`SELECT ${KOLOMMEN} FROM tasks ORDER BY status, positie, id`)
    .all<Taak>()
  return Response.json(results)
}

async function maakAan(db: D1Database, request: Request): Promise<Response> {
  const gelezen = await leesJson(request)
  if (gelezen instanceof Response) return gelezen
  const invoer = leesNieuweTaak(gelezen.body)
  if (!invoer.ok) return fout(400, invoer.fout)
  const { titel, omschrijving, status } = invoer.waarde
  const positie = await volgendePositie(db, status)
  const rij = await db
    .prepare(
      `INSERT INTO tasks (titel, omschrijving, status, positie) VALUES (?, ?, ?, ?) RETURNING ${KOLOMMEN}`,
    )
    .bind(titel, omschrijving, status, positie)
    .first<Taak>()
  return Response.json(rij, { status: 201 })
}

async function wijzig(db: D1Database, id: number, request: Request): Promise<Response> {
  const gelezen = await leesJson(request)
  if (gelezen instanceof Response) return gelezen
  const invoer = leesWijziging(gelezen.body)
  if (!invoer.ok) return fout(400, invoer.fout)
  const { titel, omschrijving, positie } = invoer.waarde
  const rij = await db
    .prepare(
      `UPDATE tasks SET titel = COALESCE(?, titel), omschrijving = COALESCE(?, omschrijving),
         positie = COALESCE(?, positie), bijgewerkt = ${NU}
       WHERE id = ? RETURNING ${KOLOMMEN}`,
    )
    .bind(titel ?? null, omschrijving ?? null, positie ?? null, id)
    .first<Taak>()
  return rij ? Response.json(rij) : fout(404, 'Taak niet gevonden.')
}

async function wijzigStatus(db: D1Database, id: number, request: Request): Promise<Response> {
  const gelezen = await leesJson(request)
  if (gelezen instanceof Response) return gelezen
  const invoer = leesStatusWijziging(gelezen.body)
  if (!invoer.ok) return fout(400, invoer.fout)
  if (!(await haalTaak(db, id))) return fout(404, 'Taak niet gevonden.')
  const { status } = invoer.waarde
  const positie = invoer.waarde.positie ?? (await volgendePositie(db, status))
  const rij = await db
    .prepare(
      `UPDATE tasks SET status = ?, positie = ?, bijgewerkt = ${NU}
       WHERE id = ? RETURNING ${KOLOMMEN}`,
    )
    .bind(status, positie, id)
    .first<Taak>()
  return rij ? Response.json(rij) : fout(404, 'Taak niet gevonden.')
}

async function verwijder(db: D1Database, id: number): Promise<Response> {
  const rij = await db.prepare('DELETE FROM tasks WHERE id = ? RETURNING id').bind(id).first()
  return rij ? new Response(null, { status: 204 }) : fout(404, 'Taak niet gevonden.')
}

/** Behandelt /api/taken en alles eronder. */
export async function taken(request: Request, db: D1Database): Promise<Response> {
  const url = new URL(request.url)
  const delen = url.pathname.split('/').filter(Boolean).slice(2) // na "api", "taken"
  const { method } = request

  if (delen.length === 0) {
    if (method === 'GET') return lijst(db, url)
    if (method === 'POST') return maakAan(db, request)
    return fout(405, 'Alleen GET en POST zijn toegestaan.')
  }

  if (!/^[1-9]\d*$/.test(delen[0]) || delen.length > 2) return fout(404, 'Onbekende route.')
  const id = Number(delen[0])
  if (!Number.isSafeInteger(id)) return fout(404, 'Onbekende route.')

  if (delen.length === 1) {
    if (method === 'PATCH') return wijzig(db, id, request)
    if (method === 'DELETE') return verwijder(db, id)
    return fout(405, 'Alleen PATCH en DELETE zijn toegestaan.')
  }
  if (delen[1] === 'status') {
    if (method === 'PATCH') return wijzigStatus(db, id, request)
    return fout(405, 'Alleen PATCH is toegestaan.')
  }
  return fout(404, 'Onbekende route.')
}
