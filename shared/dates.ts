export function localDay(offset = 0, now = new Date()) {
  const date = new Date(now)
  date.setDate(date.getDate() + offset)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function shortDate(iso: string) {
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}
export function timestamp(iso: string) {
  return (
    shortDate(iso) +
    ' ' +
    new Date(iso).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
  )
}
