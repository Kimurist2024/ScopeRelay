// Accept only a single amount in yen. Decimal Japanese magnitude units are exact.
export function yen(raw: string): number | undefined {
  const match = raw
    .normalize('NFKC')
    .trim()
    .match(/^(?:(?:¥|JPY)\s*)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*([億万]?)(?:円|JPY)?$/i)
  if (!match) return
  const [, whole, decimal = '', unit] = match
  const places = unit === '億' ? 8 : unit === '万' ? 4 : 0
  if (decimal.length > places) return
  const amount = Number(whole.replaceAll(',', '') + decimal.padEnd(places, '0'))
  return Number.isSafeInteger(amount) ? amount : undefined
}

const offsets = new Map([
  ['today', 0],
  ['tomorrow', 1],
  ['day after tomorrow', 2],
  ['今日', 0],
  ['本日', 0],
  ['明日', 1],
  ['明後日', 2],
])

export function deadline(raw: string, today: string, japanese = false): string | undefined {
  const value = raw
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/まで(に)?$/, '')
    .trim()
  const days = offsets.get(value)
  if (days !== undefined) {
    // Calendar arithmetic on the caller's local date, independent of timezone and DST.
    const date = new Date(today + 'T00:00:00Z')
    if (!Number.isFinite(date.getTime())) return
    date.setUTCDate(date.getUTCDate() + days)
    return date.toISOString().slice(0, 10)
  }
  const match = value.match(/^(?:(\d{4})[-/年])?(\d{1,2})[-/月](\d{1,2})日?$/)
  if (!match) return
  const [, year, month, day] = match
  const iso = [year ?? today.slice(0, 4), month.padStart(2, '0'), day.padStart(2, '0')].join('-')
  // Avoid ambiguous month/day shorthand and guessing which year the author intended.
  if (year === '0000' || (!year && iso < today)) return
  if (!year && !japanese && !value.includes('月') && Number(day) <= 12) return
  const date = new Date(iso + 'T00:00:00Z')
  if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso)) return iso
}
