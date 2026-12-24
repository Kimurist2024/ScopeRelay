import { Circle, CircleCheck, CircleDashed, CircleHelp, CircleSlash, CircleAlert } from 'lucide-react'
import type { Status, Ticket } from '../shared/model'
import { localDay, shortDate } from '../shared/dates'

export const labels: Record<Status, string> = {
  pending: 'New',
  reviewing: 'In review',
  needs_info: 'Needs info',
  approved: 'Approved',
  conditional: 'Conditional',
  declined: 'Declined',
}

export const ticketNo = (id: number) => 'SR-' + String(id).padStart(3, '0')
export const yen = (amount: number | null) =>
  amount === null ? 'Not set' : '¥' + amount.toLocaleString('en-US')

const statusIcons = {
  pending: CircleDashed,
  reviewing: Circle,
  needs_info: CircleHelp,
  approved: CircleCheck,
  conditional: CircleAlert,
  declined: CircleSlash,
}

export function Badge({ status }: { status: Status }) {
  const Icon = statusIcons[status]
  return (
    <span className={'status ' + status}>
      <Icon />
      {labels[status]}
    </span>
  )
}

function relativeDate(due: string) {
  if (due < localDay()) return 'Overdue'
  if (due === localDay()) return 'Today'
  if (due === localDay(1)) return 'Tomorrow'
  return ''
}

export function Due({ item, full = false }: { item: Ticket; full?: boolean }) {
  const { due } = item
  const date = new Date(due + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const label = item.decision ? '' : relativeDate(due)
  const compact = due.slice(0, 4) === localDay().slice(0, 4) ? shortDate(due) : date
  const display = full && label ? label + ', ' + date : label || (full ? date : compact)
  return (
    <time dateTime={due} title={date} className={label && label !== 'Tomorrow' ? 'urgent' : ''}>
      {display}
    </time>
  )
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase()
  const tone = ['mint', 'violet', 'blue', 'amber', 'pink'][name.charCodeAt(0) % 5]
  return (
    <span className={'avatar ' + tone} aria-hidden="true">
      {initials}
    </span>
  )
}

export function Alert({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="error">
      {message}
    </p>
  ) : null
}
