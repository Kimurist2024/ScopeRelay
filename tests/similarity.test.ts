import assert from 'node:assert/strict'
import test from 'node:test'
import { findSimilar } from '../shared/intake.ts'
import type { Ticket } from '../shared/model.ts'

const today = '2026-12-31'

function ticket(id: number, overrides: Partial<Ticket> = {}): Ticket {
  return {
    id,
    title: 'SSOの対応',
    tags: ['SSO'],
    company: '東都商事',
    requester: '佐藤',
    assignee: '鈴木',
    due: today,
    amount: null,
    notes: '依頼者：佐藤\n技術担当：鈴木\n回答期限：2026年12月31日',
    repository: '',
    sample: false,
    version: 1,
    status: 'approved',
    decision: { verdict: 'approved', reasoning: '対応済み', reply: '対応済みです。', evidence: '' },
    history: [],
    updatedAt: today,
    createdAt: today,
    ...overrides,
  }
}

test('similar answers exclude unrelated templates, unresolved requests, self and sample data', () => {
  const query = ticket(1, { status: 'pending', decision: null })
  const candidates = [
    ticket(1),
    ticket(2, { tags: ['ＳＳＯ'] }),
    ticket(3, { status: 'reviewing', decision: null }),
    ticket(4, { sample: true }),
    ticket(5, { title: 'PDF の対応', tags: ['PDF'] }),
    ticket(6, { title: 'シングルサインオンの利用', tags: [] }),
  ]
  assert.deepEqual(
    findSimilar(query, candidates).map((x) => x.id),
    [2, 6],
  )
})

test('similarity supports untagged Japanese titles and returns at most three decisions', () => {
  const query = ticket(0, { title: '写真添付の容量制限', tags: [] })
  const all = [1, 2, 3, 4].map((id) =>
    ticket(id, { title: '写真添付の容量制限を緩和', tags: [], updatedAt: '2026-01-0' + id }),
  )
  assert.deepEqual(
    findSimilar(query, all).map((x) => x.id),
    [4, 3, 2],
  )
})

test('a draft can surface relevant decisions before submitting without showing demo data', () => {
  const draft = { title: '', notes: '要望：SSO を使いたい', tags: [] }
  const prior = ticket(1)
  assert.deepEqual(findSimilar(draft, [prior, ticket(2, { sample: true })]), [prior])
  assert.deepEqual(findSimilar({ ...draft, notes: '' }, [prior]), [])
})

test('sample requests only suggest other sample decisions', () => {
  const example = ticket(2, { sample: true })
  const demo = ticket(3, { sample: true })
  assert.deepEqual(findSimilar(example, [ticket(1), example, demo]), [demo])
})

test('English suggestions ignore common wording and matching sales metadata', () => {
  const notes = [
    'Customer: Blue Sky Labs',
    'Requested by: Alex Morgan',
    'Engineer: Sam Rivera',
    'Due: tomorrow',
    'Deal value: JPY 10,000',
  ].join('\n')
  const draft = { notes, title: 'Can we support custom retention policies?', tags: [] }
  const prior = ticket(1, { notes, title: 'Can we enable retention policies?', tags: [] })
  const unrelated = ticket(2, { notes, title: 'Can we support account deletion?', tags: [] })
  assert.deepEqual(findSimilar(draft, [unrelated, prior]), [prior])
})

test('an English SSO phrase in draft notes matches an existing decision', () => {
  const draft = { notes: 'Request: Does single sign-on work?', title: '', tags: [] }
  const prior = ticket(1, { title: 'SSO for enterprise customers', tags: [] })
  assert.deepEqual(findSimilar(draft, [prior]), [prior])
})
