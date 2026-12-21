// Hulpmiddel voor tests: een echte SQLite-database met dezelfde migraties, verpakt als D1.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

export function maakTestDb(): D1Database {
  const sqlite = new DatabaseSync(':memory:')
  const map = join(import.meta.dirname, '..', 'migrations')
  for (const bestand of readdirSync(map).sort()) {
    sqlite.exec(readFileSync(join(map, bestand), 'utf8'))
  }
  const prepare = (sql: string) => {
    const maak = (waarden: SQLInputValue[]) => ({
      first: async () => sqlite.prepare(sql).get(...waarden) ?? null,
      all: async () => ({ results: sqlite.prepare(sql).all(...waarden) }),
    })
    return { ...maak([]), bind: (...waarden: SQLInputValue[]) => maak(waarden) }
  }
  return { prepare } as unknown as D1Database
}
