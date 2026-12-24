import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Store, StoreError } from '../server/store.ts'
import type { Decision, RequestInput } from '../shared/model.ts'

const input: RequestInput = {
  title: 'Export audit logs',
  company: 'Example Co',
  requester: 'Jordan',
  assignee: 'Sam',
  due: '2028-02-29',
  amount: 123456,
  notes: 'We need a bulk CSV export.',
  tags: ['CSV'],
  repository: 'example/product',
}

const decision: Decision = {
  verdict: 'conditional',
  reasoning: 'Limit of 10,000 entries',
  reply: 'Each export can contain up to 10,000 entries.',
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
  const asked = store.change(id, { version: 2, type: 'ask', comment: 'How many records?' })
  assert.equal(asked.status, 'needs_info')
  assert.throws(() => store.change(id, { version: 3, type: 'decide', decision }), failure(409))
  const answered = store.change(id, { version: 3, type: 'answer', comment: 'About 20,000.' })
  assert.equal(answered.status, 'reviewing')
  assert.equal(answered.notes, input.notes)
  assert.equal(answered.history.at(-1)!.comment, 'About 20,000.')

  const closed = store.change(id, { version: 4, type: 'decide', decision })
  assert.equal(closed.status, 'conditional')
  assert.deepEqual(closed.decision, decision)
  assert.throws(() => store.change(id, { version: 5, type: 'edit', input }), failure(409))

  const reopened = store.change(id, { version: 5, type: 'reopen', comment: 'Can we raise the limit?' })
  assert.equal(reopened.status, 'reviewing')
  assert.equal(reopened.decision, null)
  assert.deepEqual(
    reopened.history.map((h) => h.actor),
    ['Jordan', 'Sam', 'Sam', 'Jordan', 'Sam', 'Jordan'],
  )
  const snapshot = reopened.history.at(-1)!.comment
  assert.equal(reopened.history.at(-1)!.reopenReason, 'Can we raise the limit?')
  assert.ok(!snapshot.includes('Can we raise the limit?'))
  for (const field of [decision.reply, decision.reasoning, decision.evidence, 'Conditional']) {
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
    input: { ...input, amount: null, title: '  New request  ', status: 'approved', sample: true },
  })
  assert.equal(edited.title, 'New request')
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
  assert.throws(
    () => store.change(id, { version, type: 'answer', comment: 'Unconfirmed' }),
    failure(409),
  )
  assert.deepEqual(store.list(), [created])
})

test('a long meeting note does not block clarifications or change who asked', (t) => {
  const store = memory(t)
  const data = { ...input, notes: 'x'.repeat(10000) }
  const { id } = store.create(data)
  store.change(id, { version: 1, type: 'ask', comment: 'When?' })
  store.change(id, { version: 2, type: 'edit', input: { ...data, assignee: 'Alex' } })
  const ticket = store.change(id, { version: 3, type: 'answer', comment: 'Tomorrow' })
  assert.equal(ticket.status, 'reviewing')
  assert.equal(ticket.notes, data.notes)
  assert.equal(ticket.history.find((h) => h.kind === 'ask')?.actor, input.assignee)
  assert.equal(ticket.history.at(-1)?.comment, 'Tomorrow')
})
