export function localDay(offset = 0, now = new Date()) {
  const date = new Date(now)
  date.setDate(date.getDate() + offset)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

const dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

export function shortDate(iso: string) {
  // A deadline has no timezone. Parsing it as UTC would shift it in the Americas.
  const date = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso)
  return dayFormat.format(date)
}

export function timestamp(iso: string) {
  const date = new Date(iso)
  const year = date.getFullYear() === new Date().getFullYear() ? '' : `, ${date.getFullYear()}`
  return `${shortDate(iso)}${year} · ${timeFormat.format(date)}`
}
