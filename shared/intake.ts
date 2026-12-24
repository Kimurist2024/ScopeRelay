import type { RequestInput, Ticket } from './model.ts'

const normalize = (text: string) => text.normalize('NFKC').toLowerCase()

function detectedTags(text: string): string[] {
  const names = new Map<string, string>()
  for (const match of text
    .normalize('NFKC')
    .matchAll(
      /\b(?:SSO|SAML|SCIM|OAuth|OIDC|MFA|API|CSV|PDF|Excel|Webhook|Slack|Salesforce|Okta|RBAC)\b|シングルサインオン|監査ログ|IP制限|データ移行|多言語/gi,
    )) {
    const tag = match[0] === 'シングルサインオン' ? 'SSO' : match[0]
    names.set(normalize(tag), tag)
  }
  return [...names.values()]
}

// Parse only one unambiguous price. Shift decimal places as strings to keep yen exact.
function yen(raw: string): number | undefined {
  const match = raw
    .normalize('NFKC')
    .trim()
    .match(/^(?:[¥￥]\s*)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*([億万]?)円?$/)
  if (!match) return
  const [, whole, decimal = '', unit] = match
  const places = unit === '億' ? 8 : unit === '万' ? 4 : 0
  if (decimal.length > places) return
  const amount = Number(whole.replaceAll(',', '') + decimal.padEnd(places, '0'))
  return Number.isSafeInteger(amount) ? amount : undefined
}

function deadline(raw: string, today: string): string | undefined {
  const value = raw
    .normalize('NFKC')
    .trim()
    .replace(/まで(に)?$/, '')
    .trim()
  const days = ['今日', '明日', '明後日'].indexOf(value === '本日' ? '今日' : value)
  if (days >= 0) {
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
  // Do not silently move a past month/day into next year.
  if (year === '0000' || (!year && iso < today)) return
  const date = new Date(iso + 'T00:00:00Z')
  if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso)) return iso
}

/** Propose fields only. The original notes and any edits remain under the caller's control. */
export function extractNotes(notes: string, today: string): Partial<RequestInput> {
  const result: Partial<RequestInput> = {}
  const fields = new Map<string, string>()
  const prose: string[] = []
  for (const line of notes.split(/\r?\n/)) {
    const text = line.trim().replace(/^[-*・]\s*/, '')
    const pair = text.match(/^([^:：]{1,12})\s*[:：]\s*(.+)$/)
    if (pair) {
      const key = pair[1].trim()
      const value = pair[2].trim()
      const prior = fields.get(key)
      fields.set(key, prior === undefined || prior === value ? value : '')
    } else {
      for (const sentence of text.split('。')) {
        if (sentence.trim()) prose.push(sentence.trim())
      }
    }
  }
  // An empty value flags conflicting labels, so prose cannot silently override them.
  const get = (...keys: string[]) => {
    const values = new Set(keys.filter((key) => fields.has(key)).map((key) => fields.get(key)))
    return values.size > 1 ? '' : values.values().next().value
  }
  const body = prose.join('。').normalize('NFKC')
  const company =
    get('顧客', '顧客名', '会社名', '企業名', '取引先') ??
    body.match(
      /^(株式会社[^。、\s]{1,40}?|[^。、\s]{1,40}?株式会社)(?:様|さん)?(?:から|より|では|が)/,
    )?.[1]
  const title =
    get('要望', 'タイトル', '件名', '相談内容', '質問', '依頼内容') ??
    body.match(/(?:要望|相談内容)は([^。]+)/)?.[1] ??
    prose.find(
      (s) => /[?？]$|ほしい|したい|可能か|できるか/.test(s) && !/までに?(?:回答|返答|返信)/.test(s),
    )
  const requester = get('依頼者', '営業担当', '営業')
  const assignee = get('技術担当', '技術担当者', 'エンジニア')
  if (company && company.length <= 120) result.company = company
  if (title && title.length <= 120) result.title = title
  if (requester && requester.length <= 60) result.requester = requester
  if (assignee && assignee.length <= 60) result.assignee = assignee

  const price =
    get('案件規模', '案件金額', '予算', '金額', '契約金額') ??
    body.match(/(?:案件規模|案件金額|予算|契約金額)は?\s*([^、。]+?)(?=です|[、。]|$)/)?.[1]
  const amount = price && yen(price)
  if (typeof amount === 'number') result.amount = amount

  const date =
    get('回答期限', '期限', '回答期日', '回答希望日') ??
    body.match(/(?:^|[、。\s])(?:回答期限|回答希望日|期限)は?\s*([^、。]+?)(?=です|[、。]|$)/)?.[1] ??
    body.match(/(?:^|[、。\s])(本日|今日|明日|明後日|[\d年月日/-]+)までに?(?:ご?回答|返答|返信)/)?.[1]
  const due = date && deadline(date, today)
  if (due) result.due = due

  const explicit = get('タグ')
  const tags = explicit
    ? explicit.split(/[、,，\s]+/).map((tag) => tag.replace(/^#/, ''))
    : detectedTags(notes)
  const unique = [...new Set(tags.filter((tag) => tag && tag.length <= 30))].slice(0, 8)
  if (unique.length) result.tags = unique
  return result
}

const segmenter = new Intl.Segmenter('ja', { granularity: 'word' })
const common = new Set(
  '顧客 会社 株式会社 依頼 担当 営業 技術 回答 期限 案件 規模 要望 相談 確認 対応 必要 機能 導入 利用 可能 追加 検討 希望 できる でき したい ます です ある する ほしい たい お願い について ください the and for can with how'.split(
    ' ',
  ),
)

export type SimilarityQuery = Pick<Ticket, 'title' | 'notes' | 'tags'> &
  Partial<Pick<Ticket, 'id' | 'sample'>>

function terms(ticket: SimilarityQuery): Map<string, number> {
  const weights = new Map<string, number>()
  // Common pasted sales templates have the same names and dates across unrelated deals.
  const notes = ticket.notes.replace(
    /^[ \t*・-]*(?:顧客名?|会社名|企業名|取引先|依頼者|営業担当|営業|技術担当者?|エンジニア|案件規模|案件金額|予算|金額|契約金額|回答期限|期限|回答期日|回答希望日|タグ)[ \t]*[:：].*$/gm,
    '',
  )
  for (const [text, weight] of [
    [notes, 1],
    [ticket.title, 2],
  ] as const) {
    for (const { segment, isWordLike } of segmenter.segment(normalize(text))) {
      if (isWordLike && segment.length >= 2 && !common.has(segment) && /\p{L}/u.test(segment)) {
        weights.set(segment, weight)
      }
    }
  }
  for (const tag of detectedTags(ticket.title + ' ' + notes)) weights.set(normalize(tag), 3)
  for (const tag of ticket.tags) weights.set(normalize(tag.trim()), 4)
  return weights
}

/** A shared tag or multiple specific words count more than repeated generic prose. */
export function findSimilar(ticket: SimilarityQuery, all: Ticket[]): Ticket[] {
  const query = terms(ticket)
  if (!query.size) return []
  return all
    .filter((other) => other.id !== ticket.id && other.decision && other.sample === !!ticket.sample)
    .map((other) => {
      let score = 0
      for (const [term, weight] of terms(other)) score += weight * (query.get(term) ?? 0)
      return { other, score }
    })
    .filter(({ score }) => score >= 6)
    .sort((a, b) => b.score - a.score || b.other.updatedAt.localeCompare(a.other.updatedAt))
    .slice(0, 3)
    .map(({ other }) => other)
}
