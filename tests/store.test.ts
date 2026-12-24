import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { Store, StoreError } from '../server/store.ts'
import type { Decision, RequestInput } from '../shared/model.ts'

const input: RequestInput = {
  title: '監査ログの一括出力',
  company: 'テスト株式会社',
  requester: '佐藤',
  assignee: '鈴木',
  due: '2028-02-29',
  amount: 123456,
  notes: 'CSVの一括出力が必要です。',
  tags: ['CSV'],
  repository: 'example/product',
}

const decision: Decision = {
  verdict: 'conditional',
  reasoning: '上限は1万件',
  reply: '1万件ずつ出力できます。',
  evidence: 'https://example.com/docs/csv',
}

const failure = (status: number) => (error: unknown) =>
  error instanceof StoreError && error.status === status

function memory(t: TestContext) {
  const store = new Store(':memory:')
  t.after(() => store.close())
  return store
}

test('clarification, decision and reconsideration preserve the original answer', (t) => {
  const store = memory(t)
  const ticket = store.create(input)
  const { id } = ticket
  assert.equal(ticket.status, 'pending')
  assert.equal(store.change(id, { version: 1, type: 'review' }).status, 'reviewing')
  const asked = store.change(id, { version: 2, type: 'ask', comment: '何件ですか？' })
  assert.equal(asked.status, 'needs_info')
  assert.throws(() => store.change(id, { version: 3, type: 'decide', decision }), failure(409))
  const answered = store.change(id, { version: 3, type: 'answer', comment: '約2万件です。' })
  assert.equal(answered.status, 'reviewing')
  assert.equal(answered.notes, input.notes)
  assert.equal(answered.history.at(-1)!.comment, '約2万件です。')

  const closed = store.change(id, { version: 4, type: 'decide', decision })
  assert.equal(closed.status, 'conditional')
  assert.deepEqual(closed.decision, decision)
  assert.throws(() => store.change(id, { version: 5, type: 'edit', input }), failure(409))

  const reopened = store.change(id, { version: 5, type: 'reopen', comment: '上限を変更できますか？' })
  assert.equal(reopened.status, 'reviewing')
  assert.equal(reopened.decision, null)
  assert.deepEqual(
    reopened.history.map((h) => h.actor),
    ['佐藤', '鈴木', '鈴木', '佐藤', '鈴木', '佐藤'],
  )
  const snapshot = reopened.history.at(-1)!.comment
  assert.equal(reopened.history.at(-1)!.reopenReason, '上限を変更できますか？')
  assert.ok(!snapshot.includes('上限を変更できますか？'))
  for (const field of [decision.reply, decision.reasoning, decision.evidence, '条件付き']) {
    assert.ok(snapshot.includes(field))
  }
  assert.deepEqual(store.list(), [reopened])
})

test('a stale writer cannot silently overwrite a newer edit', (t) => {
  const store = memory(t)
  const { id, version } = store.create(input)
  const edited = store.change(id, {
    type: 'edit',
    version,
    input: { ...input, amount: null, title: '  新しい依頼  ', status: 'approved', sample: true },
  })
  assert.equal(edited.title, '新しい依頼')
  assert.equal(edited.sample, false)
  assert.equal(edited.status, 'pending')
  assert.throws(() => store.change(id, { version, type: 'decide', decision }), failure(409))
  assert.deepEqual(store.list(), [edited])
  const next = store.change(id, { version: edited.version, type: 'decide', decision })
  assert.equal(next.status, decision.verdict)
})

test('invalid fields and transitions leave persisted data untouched', (t) => {
  const store = memory(t)
  for (const invalid of [
    { due: '2027-02-29' },
    { tags: [''] },
    { tags: ['tag'.repeat(11)] },
    { repository: 'user/..' },
    { title: '   ' },
    { notes: 'a'.repeat(10001) },
    { amount: -1 },
    { amount: 0.8 },
    { amount: Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    assert.throws(() => store.create({ ...input, ...invalid }), failure(400))
  }
  const created = store.create(input)
  const { id, version } = created
  for (const invalid of [
    { type: 'decide', decision: { ...decision, verdict: 'pending' } },
    { type: 'decide', decision: { ...decision, evidence: 'file:///invalid' } },
    { type: 'ask', comment: ' ' },
    { type: 'other' },
    { type: 'review', version: undefined },
  ]) {
    assert.throws(() => store.change(id, { version, ...invalid }), failure(400))
  }
  assert.throws(() => store.change(id + 1, { version, type: 'review' }), failure(404))
  assert.throws(() => store.change(id, { version, type: 'answer', comment: '未確認' }), failure(409))
  assert.deepEqual(store.list(), [created])
})

test('samples stay removed after restart and their IDs are never reused', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'scoperelay-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'test.sqlite')
  const demo = { ...memory(t).create(input), id: 10, sample: true }
  const first = new Store(path, [demo])
  assert.deepEqual(first.list(), [demo])
  first.clearSamples()
  first.close()

  const second = new Store(path, [demo])
  assert.deepEqual(second.list(), [])
  const ticket = second.create(input)
  assert.ok(ticket.id > demo.id)
  second.clearSamples()
  second.close()

  const third = new Store(path, [demo])
  assert.deepEqual(third.list(), [ticket])
  third.close()
})

test('a long meeting note does not block clarifications or change who asked', (t) => {
  const store = memory(t)
  const data = { ...input, notes: 'x'.repeat(10000) }
  const { id } = store.create(data)
  store.change(id, { version: 1, type: 'ask', comment: 'いつ？' })
  store.change(id, { version: 2, type: 'edit', input: { ...data, assignee: '田中' } })
  const ticket = store.change(id, { version: 3, type: 'answer', comment: '明日' })
  assert.equal(ticket.status, 'reviewing')
  assert.equal(ticket.notes, data.notes)
  assert.equal(ticket.history.find((h) => h.kind === 'ask')?.actor, input.assignee)
  assert.equal(ticket.history.at(-1)?.comment, '明日')
})
