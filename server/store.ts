import { DatabaseSync } from 'node:sqlite'
import type { Decision, HistoryEntry, RequestInput, Status, Ticket, Verdict } from '../shared/model.ts'

export class StoreError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function invalid(message: string): never {
  throw new StoreError(400, message)
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid('入力形式が正しくありません。')
  }
  return value as Record<string, unknown>
}

function text(value: unknown, label: string, limit: number, optional = false): string {
  if (optional && value === undefined) return ''
  if (typeof value !== 'string' || (!optional && !value.trim())) {
    invalid(`${label}を入力してください。`)
  }
  const trimmed = value.trim()
  if (trimmed.length > limit) invalid(`${label}は${limit}文字以内で入力してください。`)
  return trimmed
}

function requestInput(input: unknown): RequestInput {
  const data = record(input)
  const due = text(data.due, '回答期限', 10)
  if (
    !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(due) ||
    !Number.isFinite(Date.parse(due)) ||
    new Date(due).toISOString().slice(0, 10) !== due
  )
    invalid('回答期限に有効な日付を指定してください。')

  const { amount, tags } = data
  if (amount !== null && (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0)) {
    invalid('案件金額は0以上の整数で入力してください。')
  }
  if (!Array.isArray(tags) || tags.length > 8) invalid('タグは8件まで指定できます。')
  const repository = text(data.repository, 'リポジトリ', 140, true)
  if (
    repository &&
    !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/(?!\.{1,2}$)[\w.-]{1,100}$/i.test(repository)
  ) {
    invalid('リポジトリは owner/repo の形式で入力してください。')
  }
  return {
    title: text(data.title, '件名', 120),
    company: text(data.company, '顧客名', 120),
    requester: text(data.requester, '依頼者', 60),
    assignee: text(data.assignee, '技術担当', 60),
    due,
    amount,
    notes: text(data.notes, '商談メモ', 10000),
    tags: [...new Set(tags.map((tag) => text(tag, 'タグ', 30)))],
    repository,
  }
}

const labels: Record<Verdict, string> = {
  approved: '対応可',
  conditional: '条件付き',
  declined: '対応不可',
}

function decisionInput(input: unknown): Decision {
  const data = record(input)
  const { verdict } = data
  if (verdict !== 'approved' && verdict !== 'conditional' && verdict !== 'declined') {
    invalid('判断結果を選択してください。')
  }
  const evidence = text(data.evidence, '根拠のURL', 2048, true)
  if (evidence && (!/^https?:\/\//i.test(evidence) || !URL.canParse(evidence))) {
    invalid('根拠には http または https のURLを入力してください。')
  }
  return {
    verdict,
    reasoning: text(data.reasoning, '判断理由', 4000),
    reply: text(data.reply, '顧客向け回答', 4000),
    evidence,
  }
}

function applyChange(ticket: Ticket, data: Record<string, unknown>, at: string) {
  const { requester, assignee, decision } = ticket
  function requireStatus(...allowed: Status[]) {
    if (!allowed.includes(ticket.status)) {
      throw new StoreError(409, '現在のステータスではこの操作はできません。')
    }
  }
  function log(actor: string, action: string, comment = '', kind?: HistoryEntry['kind']) {
    ticket.history.push({ at, actor, action, comment, ...(kind ? { kind } : {}) })
  }
  switch (data.type) {
    case 'edit': {
      requireStatus('pending', 'reviewing', 'needs_info')
      Object.assign(ticket, requestInput(data.input))
      log(requester, '依頼内容を更新')
      break
    }
    case 'review':
      requireStatus('pending')
      ticket.status = 'reviewing'
      log(assignee, '検討を開始')
      break
    case 'ask':
      requireStatus('pending', 'reviewing')
      ticket.status = 'needs_info'
      log(assignee, '追加情報を依頼', text(data.comment, '確認事項', 2000), 'ask')
      break
    case 'answer': {
      requireStatus('needs_info')
      const answer = text(data.comment, '回答', 2000)
      ticket.status = 'reviewing'
      log(requester, '追加情報を回答', answer, 'answer')
      break
    }
    case 'decide':
      requireStatus('pending', 'reviewing')
      ticket.decision = decisionInput(data.decision)
      ticket.status = ticket.decision.verdict
      log(assignee, `「${labels[ticket.status]}」と判断`, ticket.decision.reasoning)
      break
    case 'reopen': {
      if (!decision) throw new StoreError(409, '判断済みの依頼のみ再検討できます。')
      const reason = text(data.comment, '再検討の理由', 2000)
      const previous = [
        `前回の判断：${labels[decision.verdict]}`,
        `判断理由：${decision.reasoning}`,
        `顧客向け回答：${decision.reply}`,
        decision.evidence,
      ]
        .filter(Boolean)
        .join('\n')
      ticket.status = 'reviewing'
      ticket.decision = null
      ticket.history.push({
        at,
        actor: requester,
        action: '再検討を依頼',
        kind: 'reopen',
        reopenReason: reason,
        comment: previous,
      })
      break
    }
    default:
      invalid('操作を指定してください。')
  }
  ticket.updatedAt = at
  ticket.version++
}

function decode(row: Record<string, unknown>): Ticket {
  return { ...JSON.parse(String(row.body)), id: Number(row.id) }
}

export class Store {
  private readonly db: DatabaseSync

  constructor(path: string, seeds: Ticket[] = []) {
    this.db = new DatabaseSync(path)
    this.db.exec('PRAGMA busy_timeout = 5000')
    // Seed only on schema creation. An empty table may be intentional.
    this.db.exec('BEGIN IMMEDIATE')
    try {
      if (this.db.prepare('PRAGMA user_version').get()?.user_version === 0) {
        this.db.exec(`
          CREATE TABLE tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            body TEXT NOT NULL CHECK(json_valid(body))
          ) STRICT;
          PRAGMA user_version = 1;
        `)
        const insert = this.db.prepare('INSERT INTO tickets (id, body) VALUES (?, ?)')
        for (const { id, ...seed } of seeds) insert.run(id, JSON.stringify(seed))
      }
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.close()
      throw error
    }
  }

  list(): Ticket[] {
    return this.db
      .prepare(
        `
      SELECT id, body FROM tickets ORDER BY json_extract(body, '$.updatedAt') DESC, id DESC
    `,
      )
      .all()
      .map(decode)
  }

  create(input: unknown): Ticket {
    const fields = requestInput(input)
    const at = new Date().toISOString()
    const body: Omit<Ticket, 'id'> = {
      ...fields,
      status: 'pending',
      decision: null,
      createdAt: at,
      updatedAt: at,
      history: [{ at, actor: fields.requester, action: '技術判断を依頼', comment: '' }],
      sample: false,
      version: 1,
    }
    const result = this.db.prepare('INSERT INTO tickets (body) VALUES (?)').run(JSON.stringify(body))
    return { id: Number(result.lastInsertRowid), ...body }
  }

  change(id: number, change: unknown): Ticket {
    if (!Number.isSafeInteger(id) || id < 1) invalid('依頼IDが正しくありません。')
    const data = record(change)
    const version = data.version
    if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
      invalid('依頼のバージョンが正しくありません。')
    }
    const row = this.db.prepare('SELECT id, body FROM tickets WHERE id = ?').get(id)
    if (!row) throw new StoreError(404, '依頼が見つかりません。')
    const ticket = decode(row)
    const conflict = '別の更新があります。最新の内容を確認してからやり直してください。'
    if (ticket.version !== version) throw new StoreError(409, conflict)
    applyChange(ticket, data, new Date().toISOString())
    // Compare again inside the write to cover changes from another process after SELECT.
    const { id: ticketId, ...body } = ticket
    const result = this.db
      .prepare(
        `
      UPDATE tickets SET body = ? WHERE id = ? AND json_extract(body, '$.version') = ?
    `,
      )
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
