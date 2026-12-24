import type { Ticket } from '../shared/model.ts'

const statuses = new Set(['pending', 'reviewing', 'needs_info', 'approved', 'conditional', 'declined'])

// Check the data used to render the inbox before replacing a working view.
function isTicket(value: unknown) {
  if (!value || typeof value !== 'object') return false
  const ticket = value as Ticket
  const {
    id,
    version,
    status,
    title,
    company,
    due,
    updatedAt,
    requester,
    assignee,
    notes,
    tags,
    history,
  } = ticket
  if (!Number.isSafeInteger(id) || !Number.isSafeInteger(version) || !statuses.has(status)) return false
  if (![title, company, requester, assignee, notes, updatedAt, due].every((v) => typeof v === 'string'))
    return false
  if (!Number.isFinite(Date.parse(updatedAt)) || !Number.isFinite(Date.parse(due))) return false
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === 'string')) return false
  if (
    !Array.isArray(history) ||
    !history.every((h) => typeof h?.actor === 'string' && Number.isFinite(Date.parse(h.at)))
  )
    return false
  if (['pending', 'reviewing', 'needs_info'].includes(status)) return ticket.decision === null
  return (
    ticket.decision?.verdict === status &&
    typeof ticket.decision.reply === 'string' &&
    typeof ticket.decision.reasoning === 'string'
  )
}

export function expectedBody(path: string, method: string, body: unknown) {
  if (!body || typeof body !== 'object') return false
  if (path === 'tickets' && method === 'GET') {
    return 'tickets' in body && Array.isArray(body.tickets) && body.tickets.every(isTicket)
  }
  if (path === 'tickets' || path.startsWith('tickets/')) return isTicket(body)
  if (path === 'github')
    return (
      Array.isArray(body) &&
      body.every((hit) => typeof hit?.title === 'string' && typeof hit.url === 'string')
    )
  if (path === 'draft') return 'reply' in body && typeof body.reply === 'string'
  return true
}
