const labels = {
  company: ['customer', 'company', 'client', '顧客', '顧客名', '会社名', '企業名', '取引先'],
  title: ['request', 'title', 'question', '要望', 'タイトル', '件名', '相談内容', '質問', '依頼内容'],
  requester: ['requested by', 'requester', 'sales', '依頼者', '営業担当', '営業'],
  assignee: ['engineer', 'assignee', '技術担当', '技術担当者', 'エンジニア'],
  amount: [
    'deal value',
    'deal value (jpy)',
    'budget',
    '案件規模',
    '案件金額',
    '予算',
    '金額',
    '契約金額',
  ],
  due: ['due', 'due date', 'deadline', '回答期限', '期限', '回答期日', '回答希望日'],
  tags: ['tags', 'タグ'],
}

type Field = keyof typeof labels
const byLabel = new Map<string, Field>()
for (const key of Object.keys(labels) as Field[]) {
  for (const alias of labels[key]) byLabel.set(alias, key)
}

export const normalize = (text: string) => text.normalize('NFKC').toLowerCase()

export function parseNotes(notes: string) {
  const fields: Partial<Record<Field, string>> = {}
  const lines: string[] = []
  for (const line of notes.split(/\r?\n/)) {
    const text = line.trim().replace(/^[-*・•]\s*/, '')
    const colon = text.search(/[:：]/)
    const key = colon > 0 && byLabel.get(normalize(text.slice(0, colon).trim()))
    if (!key) {
      if (text) lines.push(text)
      continue
    }
    const value = text.slice(colon + 1).trim()
    if (!value) continue
    const prior = fields[key]
    // Keep conflicting fields blank, even if a later sentence suggests another value.
    fields[key] = prior === undefined || prior === value ? value : ''
  }
  const prose = lines.join('\n')
  // Repeated template fields like names and deadlines are poor similarity signals.
  const content = [fields.title, prose].filter(Boolean).join('\n')
  return { fields, prose, content }
}

const keywords =
  /\b(?:SSO|SAML|SCIM|OAuth|OIDC|MFA|API|CSV|PDF|Excel|Webhook|Slack|Salesforce|Okta|RBAC|single[ -]sign[ -]on)\b|シングルサインオン|監査ログ|IP制限|データ移行|多言語/gi

export function detectedTags(text: string): string[] {
  const tags = text.normalize('NFKC').match(keywords) ?? []
  return tags.map((tag) => (/^(single|シングル)/i.test(tag) ? 'SSO' : tag))
}

export function noteTags(content: string, explicit?: string): string[] {
  const tags = explicit === undefined ? detectedTags(content) : explicit.split(/[、,，\s]+/)
  const unique = new Map<string, string>()
  for (const raw of tags) {
    const tag = raw.replace(/^#/, '')
    if (!tag || tag.length > 30 || unique.has(normalize(tag))) continue
    unique.set(normalize(tag), tag)
    if (unique.size === 8) break
  }
  return [...unique.values()]
}
