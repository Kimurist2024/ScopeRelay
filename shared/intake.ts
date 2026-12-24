import type { RequestInput } from './model.ts'
import { noteTags, parseNotes } from './noteFields.ts'
import { deadline, yen } from './noteValues.ts'
export { findSimilar, type SimilarityQuery } from './similarity.ts'

function companyIn(body: string) {
  const name = body.match(/^(.{1,60}?)\s+(?:wants|needs|asked for|requested)\s+/i)?.[1]
  if (name && !/^(?:we|they|it|the customer|the client)$/i.test(name)) return name
  return body.match(
    /^(株式会社[^。、\s]{1,40}?|[^。、\s]{1,40}?株式会社)(?:様|さん)?(?:から|より|では|が)/,
  )?.[1]
}

function titleIn(body: string) {
  const sentences = body.split(/。|\n/)
  return (
    body.match(/(?:要望|相談内容)は([^。\n]+)/)?.[1] ??
    sentences.find(
      (sentence) =>
        /[?？]$|\b(?:wants|needs|asked for|requested)\b|ほしい|したい|可能か|できるか/i.test(sentence) &&
        !/までに?(?:回答|返答|返信)/.test(sentence),
    )
  )
}

function priceIn(body: string) {
  return (
    body.match(/^(?:the )?(?:budget|deal value) is (.+?)\.?$/im)?.[1] ??
    body.match(/(?:案件規模|案件金額|予算|契約金額)は?\s*([^、。\n]+?)(?=です|[、。\n]|$)/)?.[1]
  )
}

function dateIn(body: string) {
  return (
    body.match(/^(?:answer|response|reply|decision) (?:is )?(?:due|by) (.+?)\.?$/im)?.[1] ??
    body.match(
      /(?:^|[、。\s])(?:回答期限|回答希望日|期限)は?\s*([^、。\n]+?)(?=です|[、。\n]|$)/,
    )?.[1] ??
    body.match(/(?:^|[、。\s])(本日|今日|明日|明後日|[\d年月日/-]+)までに?(?:ご?回答|返答|返信)/)?.[1]
  )
}

/** Suggest only known fields. The caller owns the original notes and any edits. */
export function extractNotes(notes: string, today: string): Partial<RequestInput> {
  const { fields, prose, content } = parseNotes(notes)
  const body = prose.normalize('NFKC').replace(/(?<=[.!?])\s+/g, '\n')
  const company = fields.company ?? companyIn(body)
  const title = fields.title ?? titleIn(body)
  const { requester, assignee } = fields
  const amount = yen(fields.amount ?? priceIn(body) ?? '')
  const japaneseDue = /回答期限|回答期日|回答希望日|期限|までに?(?:ご?回答|返答|返信)/.test(notes)
  const due = deadline(fields.due ?? dateIn(body) ?? '', today, japaneseDue)
  const tags = noteTags(content, fields.tags)

  const result: Partial<RequestInput> = {}
  if (company && company.length <= 120) result.company = company
  if (title && title.length <= 120) result.title = title
  if (requester && requester.length <= 60) result.requester = requester
  if (assignee && assignee.length <= 60) result.assignee = assignee
  if (amount !== undefined) result.amount = amount
  if (due) result.due = due
  if (tags.length) result.tags = tags
  return result
}
