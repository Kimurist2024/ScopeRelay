import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brief, latestReopenReason } from '../shared/brief.ts'
import { sampleTickets } from '../server/samples.ts'
import { Store } from '../server/store.ts'

test('the handoff routes the open question and keeps internal decisions out of the reply', () => {
  const samples = sampleTickets()
  const question = samples.find((s) => s.status === 'needs_info')!
  const completed = samples.find((s) => s.status === 'approved')!
  assert.ok(brief(question).includes(question.history.at(-1)!.comment))
  assert.ok(!brief(question).includes(question.notes))
  assert.ok(brief(completed).includes(completed.decision!.reply))
  assert.ok(!brief(completed).includes(completed.decision!.reasoning))
  assert.ok(!brief(completed).includes(String(completed.amount)))
})

test('handoffs retain every clarification and only the latest reason for reopening', (t) => {
  const store = new Store(':memory:')
  t.after(() => store.close())
  const { id } = store.create(sampleTickets()[0])
  store.change(id, { type: 'ask', version: 1, comment: 'How many sites?' })
  store.change(id, { type: 'answer', version: 2, comment: '15 sites.' })
  store.change(id, { type: 'ask', version: 3, comment: 'When?' })
  const answered = store.change(id, { type: 'answer', version: 4, comment: 'Next month.' })
  assert.match(
    brief(answered),
    /Question · How many sites\?\nAnswer · 15 sites\.\n\nQuestion · When\?\nAnswer · Next month\./,
  )
  const decision = {
    verdict: 'declined',
    reasoning: 'Staffing constraints',
    reply: 'We cannot offer this service.',
    evidence: 'https://example.com/internal',
  }
  const done = store.change(id, { type: 'decide', version: 5, decision })
  assert.doesNotMatch(brief(done), /Declined|Staffing|example.com/)
  store.change(id, { type: 'reopen', version: 6, comment: 'More sites' })
  store.change(id, { type: 'decide', version: 7, decision })
  const opened = store.change(id, { type: 'reopen', version: 8, comment: 'New timeline' })
  const message = brief(opened)
  assert.match(message, /Reason for reopening\nNew timeline/)
  assert.match(message, /15 sites\./)
  assert.doesNotMatch(message, /More sites|Declined|Staffing|example.com|cannot offer/)
})

test('old or unrecognized reopen comments never expose the previous decision', () => {
  const ticket = sampleTickets()[0]
  const entry = { ...ticket.history[0], kind: 'reopen' as const, comment: 'Private' }
  ticket.history.push(entry)
  assert.equal(latestReopenReason(ticket), '')
  assert.doesNotMatch(brief(ticket), /Private/)
  entry.comment = 'New constraints\n\n前回の判断：対応不可\n判断理由：Private\nhttps://example.com/'
  assert.equal(latestReopenReason(ticket), 'New constraints')
  assert.match(brief(ticket), /New constraints/)
  assert.doesNotMatch(brief(ticket), /対応不可|Private|example.com/)
})
