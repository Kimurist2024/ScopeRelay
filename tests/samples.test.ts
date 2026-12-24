import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test, type TestContext } from 'node:test'
import { sampleTickets } from '../server/samples.ts'
import { Store } from '../server/store.ts'
import type { Ticket } from '../shared/model.ts'

function temporaryDatabase(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'scoperelay-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return join(dir, 'test.sqlite')
}

test('samples stay removed after restart and their IDs are never reused', (t) => {
  const path = temporaryDatabase(t)
  const [demo] = sampleTickets()
  const first = new Store(path, [demo])
  assert.deepEqual(first.list(), [demo])
  first.clearSamples()
  first.close()

  const second = new Store(path, [demo])
  assert.deepEqual(second.list(), [])
  const ticket = second.create(demo)
  assert.ok(ticket.id > demo.id)
  second.clearSamples()
  second.close()

  const third = new Store(path, [demo])
  assert.deepEqual(third.list(), [ticket])
  third.close()
})

// Original Japanese fixture from v0.1.0. No user-entered text is translated.
const at = new Date(2026, 11, 24, 12).toISOString()
const original: Ticket = {
  id: 11,
  company: 'ブルーリッジ株式会社',
  title: '監査ログのCSVエクスポート',
  notes:
    '監査に備えて過去1年分の操作ログを毎月CSVで保存したいとのことです。管理画面からの出力上限と対象項目を確認したいです。',
  tags: ['監査ログ', 'CSV'],
  amount: 5_400_000,
  requester: '高橋 蓮',
  assignee: '中村 遥',
  due: '2026-12-25',
  repository: '',
  status: 'pending',
  decision: null,
  history: [{ at, actor: '高橋 蓮', action: '技術判断を依頼', comment: '' }],
  createdAt: at,
  updatedAt: at,
  sample: true,
  version: 1,
}

test('untouched v0.1 examples display in English without a database rewrite', (t) => {
  const path = temporaryDatabase(t)
  const store = new Store(path, [original])
  const [ticket] = store.list()
  assert.deepEqual(ticket, store.get(original.id))
  assert.equal(ticket.company, 'Beacon Health')
  assert.equal(ticket.due, original.due)
  assert.equal(ticket.createdAt, original.createdAt)
  store.close()

  const db = new DatabaseSync(path, { readOnly: true })
  t.after(() => db.close())
  const row = db.prepare('SELECT body FROM tickets').get()
  assert.deepEqual({ id: original.id, ...JSON.parse(String(row?.body)) }, original)
})

test('existing requests and edited examples keep their content', () => {
  for (const change of [
    { sample: false },
    { title: 'Custom title' },
    { notes: 'Original text from the user' },
    { due: '2026-12-26' },
    { version: 2 },
  ]) {
    const edited = { ...original, ...change }
    const store = new Store(':memory:', [edited])
    assert.deepEqual(store.list(), [edited])
    store.close()
  }
})
