import type { Decision, RequestInput, Ticket } from '../shared/model.ts'
import { localDay } from '../shared/dates.ts'
import { requests } from './sampleRequests.ts'
import { decisions } from './sampleDecisions.ts'
import { applyChange, newRequest } from './workflow.ts'

export interface Example extends Omit<RequestInput, 'due' | 'repository'> {
  id: number
  dueInDays: number
  ageHours: number
  reviewHours?: number
  question?: string
  decision?: Decision
}

export const examples = [...requests, ...decisions]

/** Build fictional tickets through the same transitions used by normal requests. */
export function buildSample(example: Example, now: Date): Ticket {
  const { id, dueInDays, ageHours, reviewHours, question, decision, ...fields } = example
  const start = now.getTime() - ageHours * 3_600_000
  const after = (hours: number) => new Date(start + hours * 3_600_000).toISOString()
  const input = { ...fields, due: localDay(dueInDays, now), repository: '' }
  const ticket = { ...newRequest(input, after(0)), id, sample: true }
  if (reviewHours === undefined) return ticket

  applyChange(ticket, { type: 'review' }, after(reviewHours / 2))
  if (question) applyChange(ticket, { type: 'ask', comment: question }, after(reviewHours))
  if (decision) applyChange(ticket, { type: 'decide', decision }, after(reviewHours))
  return ticket
}

export function sampleTickets(): Ticket[] {
  const now = new Date()
  return examples.map((example) => buildSample(example, now))
}
