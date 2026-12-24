import type { Decision, HistoryEntry, RequestInput, Status, Ticket, Verdict } from '../shared/model.ts'
import { decisionInput, invalid, requestInput, StoreError, text } from './validation.ts'

const verdictName: Record<Verdict, string> = {
  approved: 'Approved',
  conditional: 'Conditional',
  declined: 'Declined',
}

export function newRequest(fields: RequestInput, at: string): Omit<Ticket, 'id'> {
  return {
    ...fields,
    status: 'pending',
    decision: null,
    createdAt: at,
    updatedAt: at,
    history: [{ at, actor: fields.requester, action: 'requested a review', comment: '' }],
    sample: false,
    version: 1,
  }
}

function requireStatus(ticket: Ticket, ...allowed: Status[]) {
  if (!allowed.includes(ticket.status)) {
    throw new StoreError(409, 'This action is unavailable in the current state. Refresh the request.')
  }
}

function snapshot(decision: Decision) {
  return [
    `Previous decision · ${verdictName[decision.verdict]}`,
    `Rationale · ${decision.reasoning}`,
    `Customer reply · ${decision.reply}`,
    decision.evidence,
  ]
    .filter(Boolean)
    .join('\n')
}

type Entry = Omit<HistoryEntry, 'at'>

function transition(ticket: Ticket, change: Record<string, unknown>): Entry {
  const { requester, assignee, decision } = ticket
  switch (change.type) {
    case 'edit':
      requireStatus(ticket, 'pending', 'reviewing', 'needs_info')
      Object.assign(ticket, requestInput(change.input))
      return { actor: requester, action: 'updated the request', comment: '' }
    case 'review':
      requireStatus(ticket, 'pending')
      ticket.status = 'reviewing'
      return { actor: assignee, action: 'started the review', comment: '' }
    case 'ask': {
      requireStatus(ticket, 'pending', 'reviewing')
      const comment = text(change.comment, 'Question', 2000)
      ticket.status = 'needs_info'
      return { actor: assignee, action: 'asked for more information', comment, kind: 'ask' }
    }
    case 'answer': {
      requireStatus(ticket, 'needs_info')
      const comment = text(change.comment, 'Answer', 2000)
      ticket.status = 'reviewing'
      return { actor: requester, action: 'answered the question', comment, kind: 'answer' }
    }
    case 'decide':
      requireStatus(ticket, 'pending', 'reviewing')
      ticket.decision = decisionInput(change.decision)
      ticket.status = ticket.decision.verdict
      return {
        actor: assignee,
        action: `recorded a decision · ${verdictName[ticket.status]}`,
        comment: ticket.decision.reasoning,
      }
    case 'reopen': {
      if (!decision) throw new StoreError(409, 'Only a completed request can be reopened.')
      const reopenReason = text(change.comment, 'Reason for reopening', 2000)
      ticket.status = 'reviewing'
      ticket.decision = null
      return {
        actor: requester,
        action: 'reopened the request',
        kind: 'reopen',
        reopenReason,
        comment: snapshot(decision),
      }
    }
    default:
      invalid('Choose a valid request action.')
  }
}

export function applyChange(ticket: Ticket, change: Record<string, unknown>, at: string) {
  const entry = transition(ticket, change)
  ticket.history.push({ at, ...entry })
  ticket.updatedAt = at
  ticket.version++
}
