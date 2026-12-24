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
  store.change(id, { type: 'ask', version: 1, comment: '何拠点ですか？' })
  store.change(id, { type: 'answer', version: 2, comment: '15拠点です。' })
  store.change(id, { type: 'ask', version: 3, comment: '開始日は？' })
  const answered = store.change(id, { type: 'answer', version: 4, comment: '来月です。' })
  assert.match(
    brief(answered),
    /確認事項：何拠点ですか？\n追加回答：15拠点です。\n\n確認事項：開始日は？\n追加回答：来月です。/,
  )
  const decision = {
    verdict: 'declined',
    reasoning: '社内の事情',
    reply: '現在はご用意がありません。',
    evidence: 'https://example.com/internal',
  }
  const done = store.change(id, { type: 'decide', version: 5, decision })
  assert.doesNotMatch(brief(done), /対応不可|社内の事情|example.com/)
  store.change(id, { type: 'reopen', version: 6, comment: '旧条件で再検討' })
  store.change(id, { type: 'decide', version: 7, decision })
  const opened = store.change(id, { type: 'reopen', version: 8, comment: '新条件で再検討' })
  const message = brief(opened)
  assert.match(message, /再検討の理由：新条件で再検討/)
  assert.match(message, /15拠点です。/)
  assert.doesNotMatch(message, /旧条件|対応不可|社内の事情|example.com|ご用意/)
})

test('old or unrecognized reopen comments never expose the previous decision', () => {
  const ticket = sampleTickets()[0]
  const entry = { ...ticket.history[0], kind: 'reopen' as const, comment: '社内限定' }
  ticket.history.push(entry)
  assert.equal(latestReopenReason(ticket), '')
  assert.doesNotMatch(brief(ticket), /社内限定/)
  entry.comment = '条件の変更\n\n前回の判断：対応不可\n判断理由：社内限定\nhttps://example.com/'
  assert.equal(latestReopenReason(ticket), '条件の変更')
  assert.match(brief(ticket), /条件の変更/)
  assert.doesNotMatch(brief(ticket), /対応不可|社内限定|example.com/)
})
