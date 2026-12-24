import assert from 'node:assert/strict'
import test from 'node:test'
import { extractNotes } from '../shared/intake.ts'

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

test('recognizes English labels, list bullets, names, punctuation and mixed case', () => {
  const notes = [
    '• CUSTOMER: Northstar Labs',
    '  - Request: Can we use SAML for single sign-on?',
    '* Requested By: Alex Morgan',
    'Engineer: Sam Rivera',
    'Deal value (JPY): JPY 6,000,000',
    'Due: Tomorrow',
  ].join('\r\n')
  assert.deepEqual(extractNotes(notes, today), {
    company: 'Northstar Labs',
    title: 'Can we use SAML for single sign-on?',
    requester: 'Alex Morgan',
    assignee: 'Sam Rivera',
    amount: 6_000_000,
    due: '2027-01-01',
    tags: ['SAML', 'SSO'],
  })
})

test('extracts a direct question and honors explicit tags and dates', () => {
  const notes = [
    'Customer: Slack',
    'Can we export CSV files?',
    'Tags: #Billing, billing, #Export',
    'Due: 2028-02-29',
  ].join('\n')
  assert.deepEqual(extractNotes(notes, today), {
    company: 'Slack',
    title: 'Can we export CSV files?',
    due: '2028-02-29',
    tags: ['Billing', 'Export'],
  })
  assert.equal(extractNotes('Due: TODAY', today).due, today)
  assert.equal(extractNotes('Due: 5/6', '2026-01-01').due, undefined)
  assert.equal(extractNotes('回答期限：5/6', '2026-01-01').due, '2026-05-06')
})

test('keeps yen exact and never interprets a foreign amount as yen', () => {
  for (const price of ['¥6,000,000', '6000000', '6,000,000 JPY']) {
    assert.equal(extractNotes('Deal value: ' + price, today).amount, 6_000_000)
  }
  for (const price of ['USD 500', '$4,000', '300 USD', '3.45', '100 or 200', '€120', '1,32']) {
    assert.equal(extractNotes('Deal value: ' + price, today).amount, undefined)
  }
  assert.equal(extractNotes('Deal value: 0', today).amount, 0)
})

test('conflicting labels and ambiguous dates stay blank', () => {
  const notes = 'Customer: Foo\n顧客: Bar\nDue: today\nDeadline: tomorrow\nReply by today.'
  assert.deepEqual(extractNotes(notes, today), {})
  for (const due of ['2027-02-29', '01/02/27', 'Monday', 'today or tomorrow']) {
    assert.equal(extractNotes('Due: ' + due, today).due, undefined)
  }
})

test('reads short prose without using template metadata as tags', () => {
  const notes =
    'Northstar Labs wants single sign-on. Budget is JPY 10,000. Reply by tomorrow.\nEngineer: Slack'
  assert.deepEqual(extractNotes(notes, today), {
    company: 'Northstar Labs',
    title: 'Northstar Labs wants single sign-on.',
    due: '2027-01-01',
    amount: 10000,
    assignee: 'Slack',
    tags: ['SSO'],
  })
})
