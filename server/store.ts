import { DatabaseSync } from 'node:sqlite'
import type { Ticket } from '../shared/model.ts'
import { translateSample } from './legacySamples.ts'
import { invalid, record, requestInput, StoreError } from './validation.ts'
import { applyChange, newRequest } from './workflow.ts'

export { StoreError }

function decode(row: Record<string, unknown>): Ticket {
  const ticket: Ticket = { ...JSON.parse(String(row.body)), id: Number(row.id) }
  return ticket.sample ? translateSample(ticket) : ticket
}

function initialize(db: DatabaseSync, seeds: Ticket[]) {
  // Seed only on schema creation. An empty table may be intentional.
  if (db.prepare('PRAGMA user_version').get()?.user_version !== 0) return
  db.exec(`
    CREATE TABLE tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      body TEXT NOT NULL CHECK(json_valid(body))
    ) STRICT;
    PRAGMA user_version = 1;
  `)
  const insert = db.prepare('INSERT INTO tickets (id, body) VALUES (?, ?)')
  for (const { id, ...seed } of seeds) insert.run(id, JSON.stringify(seed))
}

const conflict = 'Another edit was saved. Refresh the request and try again.'

export class Store {
  private readonly db: DatabaseSync

  constructor(path: string, seeds: Ticket[] = []) {
    this.db = new DatabaseSync(path)
    try {
      this.db.exec('PRAGMA busy_timeout = 5000')
      this.db.exec('BEGIN IMMEDIATE')
      initialize(this.db, seeds)
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.close()
      throw error
    }
  }

  list(): Ticket[] {
    return this.db
      .prepare(`SELECT id, body FROM tickets ORDER BY json_extract(body, '$.updatedAt') DESC, id DESC`)
      .all()
      .map(decode)
  }

  get(id: number): Ticket {
    if (!Number.isSafeInteger(id) || id < 1) invalid('Enter a valid request ID.')
    const row = this.db.prepare('SELECT id, body FROM tickets WHERE id = ?').get(id)
    if (!row) throw new StoreError(404, 'Request not found.')
    return decode(row)
  }

  create(input: unknown): Ticket {
    const body = newRequest(requestInput(input), new Date().toISOString())
    const result = this.db.prepare('INSERT INTO tickets (body) VALUES (?)').run(JSON.stringify(body))
    return { id: Number(result.lastInsertRowid), ...body }
  }

  change(id: number, change: unknown): Ticket {
    const data = record(change)
    const version = data.version
    if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
      invalid('Provide the request version as a positive integer.')
    }
    const ticket = this.get(id)
    if (ticket.version !== version) throw new StoreError(409, conflict)
    applyChange(ticket, data, new Date().toISOString())

    // Compare again inside the write to catch concurrent edits after get().
    const { id: ticketId, ...body } = ticket
    const result = this.db
      .prepare(`UPDATE tickets SET body = ? WHERE id = ? AND json_extract(body, '$.version') = ?`)
      .run(JSON.stringify(body), ticketId, version)
    if (!result.changes) throw new StoreError(409, conflict)
    return ticket
  }

  clearSamples(): void {
    this.db.exec("DELETE FROM tickets WHERE json_extract(body, '$.sample') = 1")
  }

  close(): void {
    this.db.close()
  }
}
