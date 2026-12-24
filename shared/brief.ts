import type { Ticket } from './model.ts'

export function latestReopenReason(ticket: Ticket): string {
  const entry = ticket.history.findLast((h) => h.kind === 'reopen')
  if (!entry) return ''
  if (entry.reopenReason !== undefined) return entry.reopenReason
  // Older records stored the reason and private decision together. Never copy an unknown format.
  const end = entry.comment.indexOf('\n\n前回の判断：')
  return end < 0 ? '' : entry.comment.slice(0, end)
}

/** Editable internal handoff. Only include the customer reply from a completed decision. */
export function brief(ticket: Ticket) {
  const { company, title, due, requester, assignee, notes, status, decision } = ticket
  const base = [
    `【${status === 'needs_info' ? '追加確認' : decision ? '技術判断' : '技術判断の依頼'}】${title}`,
    `顧客：${company}`,
    `営業：${requester} / 技術：${assignee}`,
  ]
  if (decision) return [...base, '', '顧客向け回答', decision.reply].join('\n')
  const reason = latestReopenReason(ticket)
  const lines = [...base, `回答期限：${due}`, '']
  if (reason) lines.push(`再検討の理由：${reason}`, '')
  if (status === 'needs_info') {
    const question = ticket.history.findLast((h) => h.kind === 'ask')
    return [...lines, question?.comment || ''].join('\n')
  }
  lines.push(notes)
  for (const entry of ticket.history) {
    if (entry.kind === 'ask') lines.push('', `確認事項：${entry.comment}`)
    if (entry.kind === 'answer') lines.push(`追加回答：${entry.comment}`)
  }
  return [...lines, '', '対応可否・条件・お客様への回答案をお願いします。'].join('\n')
}
