import assert from 'node:assert/strict'
import test from 'node:test'
import { localDay, shortDate, timestamp } from '../shared/dates.ts'

test('deadlines stay on their local calendar day', () => {
  assert.equal(shortDate('2028-02-29'), 'Feb 29')
  assert.equal(localDay(1, new Date(2026, 11, 31, 23, 59)), '2027-01-01')
})

test('the timeline uses local time and includes the year for older decisions', () => {
  const iso = new Date(2001, 2, 15, 15, 4).toISOString()
  assert.match(timestamp(iso), /^Mar 15, 2001 · 3:04\sPM$/)
})
