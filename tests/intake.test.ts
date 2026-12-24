import assert from 'node:assert/strict'
import test from 'node:test'
import { extractNotes, findSimilar } from '../shared/intake.ts'
import type { Ticket } from '../shared/model.ts'

const today = '2026-12-31'

test('Japanese meeting notes extract fields, leaving source text and unknown fields to the user', () => {
  const notes = [
    '・顧客：東都商事',
    '要望：SAML SSO に対応できますか？',
    '依頼者: 佐藤 花',
    '技術担当：鈴木 太郎',
    '案件規模：１，２００万円',
    '回答期限：明日',
  ].join('\r\n')
  assert.deepEqual(extractNotes(notes, today), {
    title: 'SAML SSO に対応できますか？',
    company: '東都商事',
    requester: '佐藤 花',
    assignee: '鈴木 太郎',
    amount: 12_000_000,
    due: '2027-01-01',
    tags: ['SAML', 'SSO'],
  })
})

test('extracts simple prose and prioritizes explicit fields and tags', () => {
  const notes =
    '東都株式会社から相談。シングルサインオンを導入したい。予算は1.2億円です。明後日までに回答。'
  assert.deepEqual(extractNotes(notes, today), {
    title: 'シングルサインオンを導入したい',
    company: '東都株式会社',
    amount: 120_000_000,
    due: '2027-01-02',
    tags: ['SSO'],
  })
  assert.deepEqual(extractNotes(notes + '\n要望：データ移行\nタグ：#移行、移行, CSV', today).tags, [
    '移行',
    'CSV',
  ])
})

test('ambiguous, malformed, or unrelated amounts and dates require manual entry', () => {
  for (const price of ['10,00万円', '300～500万円', '約600万円', '1.1円', '99999999999999999円']) {
    assert.equal(extractNotes('案件規模：' + price, today).amount, undefined)
  }
  for (const date of ['明日か明後日', '2027年2月29日', '1/3', '03/04/27', '来月']) {
    assert.equal(extractNotes('回答期限：' + date, today).due, undefined)
  }
  assert.deepEqual(extractNotes('2027/1/2に会議。オプションは1万円。', today), {})
  assert.equal(extractNotes('回答期限：2028年2月29日まで', today).due, '2028-02-29')
  assert.deepEqual(
    extractNotes('回答期限：本日\n回答期限：明日\n予算：1億円\n案件規模：2万円', today),
    {},
  )
  assert.deepEqual(extractNotes('契約期限は2027年2月1日です。', today), {})
})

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
