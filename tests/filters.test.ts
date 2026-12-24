import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleTickets } from '../server/samples.ts'
import { averageTime, blank, filterTickets } from '../src/filters.ts'
import { localDay } from '../shared/dates.ts'

test('due soon includes late and tomorrow requests, excluding completed ones', () => {
  const [a, b, c, , , , done] = sampleTickets()
  const late = { ...a, due: localDay(-2) }
  const tomorrow = { ...b, due: localDay(1) }
  const later = { ...c, due: localDay(2) }
  const result = filterTickets([later, tomorrow, late, done], { ...blank, folder: 'soon' })
  assert.deepEqual(result, [late, tomorrow])
})

test('inbox combines engineer, status and search terms from follow-up questions', () => {
  const items = sampleTickets()
  const ticket = items.find((t) => t.status === 'needs_info')!
  const filters = { ...blank, status: ticket.status, owner: ticket.assignee, query: 'warehouse BUSIEST' }
  assert.deepEqual(filterTickets(items, filters), [ticket])
  assert.deepEqual(filterTickets(items, { ...filters, owner: 'Other' }), [])
  assert.deepEqual(filterTickets(items, { ...filters, folder: 'library' }), [])
})

test('the decision library searches reply text and sorts without changing the input', () => {
  const items = sampleTickets()
  const initial = items.slice()
  const result = filterTickets(items, { ...blank, folder: 'library', query: '９０ days' })
  assert.equal(result.length, 1)
  assert.match(result[0].decision!.reply, /90 days/)
  const sorted = filterTickets(items, { ...blank, sort: 'value' })
  assert.ok(sorted.every((item, i) => !i || sorted[i - 1].amount! >= item.amount!))
  assert.deepEqual(items, initial)
})

test('the decision average ignores open requests', () => {
  const tickets = sampleTickets()
  const done = tickets.find((t) => t.decision)!
  const closed = { ...done, updatedAt: new Date(Date.parse(done.createdAt) + 3_660_000).toISOString() }
  assert.equal(averageTime([tickets[0]]), '—')
  assert.equal(averageTime([tickets[0], closed]), '1h 1m')
})
