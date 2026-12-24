import type { Status, Ticket } from '../shared/model.ts'
import { localDay } from '../shared/dates.ts'

export type Folder = 'board' | 'soon' | 'waiting' | 'library'
export type Filters = {
  folder: Folder
  owner: string
  status: Status | ''
  query: string
  sort: 'default' | 'recent' | 'value'
}
export const blank: Filters = { folder: 'board', owner: '', status: '', query: '', sort: 'default' }
export const headings = { board: 'Inbox', soon: 'Due soon', waiting: 'Needs info', library: 'Decisions' }

export function belongs(item: Ticket, folder: Folder) {
  if (folder === 'library') return Boolean(item.decision)
  if (item.decision) return false
  if (folder === 'soon') return item.due <= localDay(1)
  if (folder === 'waiting') return item.status === 'needs_info'
  return true
}

const normalize = (text: string) => text.trim().normalize('NFKC').toLowerCase()

function searchable(t: Ticket) {
  const answers = t.history.filter((h) => h.kind === 'answer' || h.kind === 'ask').map((h) => h.comment)
  return normalize(
    [
      t.title,
      t.company,
      t.requester,
      t.assignee,
      t.notes,
      ...t.tags,
      'SR-' + String(t.id).padStart(3, '0'),
      t.decision?.reasoning,
      t.decision?.reply,
      ...answers,
    ].join(' '),
  )
}

export function filterTickets(tickets: Ticket[], filters: Filters) {
  const { folder, owner, query, status, sort } = filters
  const words = normalize(query).split(/\s+/)
  const list = tickets.filter((t) => {
    if (!belongs(t, folder)) return false
    if (owner && t.assignee !== owner) return false
    if (status && t.status !== status) return false
    if (!words[0]) return true
    const content = searchable(t)
    return words.every((word) => content.includes(word))
  })
  if (sort === 'value') return list.sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1))
  if (sort === 'recent') return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  if (folder === 'library') return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return list.sort((a, b) => a.due.localeCompare(b.due) || b.id - a.id)
}

export function averageTime(tickets: Ticket[]) {
  const done = tickets.filter((t) => t.decision)
  if (!done.length) return '—'
  const ms = done.reduce((sum, t) => sum + Date.parse(t.updatedAt) - Date.parse(t.createdAt), 0)
  const minutes = Math.round(ms / done.length / 60_000)
  if (minutes < 1) return '<1 min'
  if (minutes < 60) return minutes + ' min'
  const remainder = minutes % 60
  return Math.floor(minutes / 60) + 'h' + (remainder ? ' ' + remainder + 'm' : '')
}
