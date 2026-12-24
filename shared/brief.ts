import type { Ticket } from './model.ts'

export function latestReopenReason(ticket: Ticket): string {
  const entry = ticket.history.findLast((h) => h.kind === 'reopen')
  if (!entry) return ''
  if (entry.reopenReason !== undefined) return entry.reopenReason
  // Early Japanese records combined the reason with private decision details.
  const end = entry.comment.indexOf('\n\n前回の判断：')
  return end < 0 ? '' : entry.comment.slice(0, end)
}

function subject(ticket: Ticket) {
  if (ticket.decision) return 'Decision'
  if (ticket.status === 'needs_info') return 'More information needed'
  return 'Review requested'
}

/** Editable team handoff. Completed requests share only the reply and routing details. */
export function brief(ticket: Ticket) {
  const { company, title, due, requester, assignee, notes, status, decision } = ticket
  const lines = [
    `[${subject(ticket)}] ${title}`,
    company,
    `Sales · ${requester}   Engineering · ${assignee}`,
  ]
  if (decision) return [...lines, '', 'Customer reply', decision.reply].join('\n')

  lines.push(`Reply due ${due}`, '')
  const reason = latestReopenReason(ticket)
  if (reason) lines.push('Reason for reopening', reason, '')
  if (status === 'needs_info') {
    const question = ticket.history.findLast((h) => h.kind === 'ask')
    return [...lines, question?.comment || ''].join('\n')
  }

  lines.push(notes)
  for (const entry of ticket.history) {
    if (entry.kind === 'ask') lines.push('', `Question · ${entry.comment}`)
    if (entry.kind === 'answer') lines.push(`Answer · ${entry.comment}`)
  }
  return [
    ...lines,
    '',
    'Please confirm what we can offer, any conditions and a reply for the customer.',
  ].join('\n')
}
