import type { Ticket } from './model.ts'
import { detectedTags, normalize, parseNotes } from './noteFields.ts'

export type SimilarityQuery = Pick<Ticket, 'title' | 'notes' | 'tags'> &
  Partial<Pick<Ticket, 'id' | 'sample'>>

const segmenter = new Intl.Segmenter('ja', { granularity: 'word' })
const common = new Set(
  `
  the and for can with how is are our their this that to from at in it of on as
  do does has have by or what be will would could when where about they us we
  needs need wants want asked request requested support supported possible
  customer client account team feature add allow enable use please available
  顧客 会社 株式会社 依頼 担当 営業 技術 回答 期限 案件 規模 要望 相談 確認 対応 必要 機能
  導入 利用 可能 追加 検討 希望 できる でき したい ます です ある する ほしい たい お願い について ください
`
    .trim()
    .split(/\s+/),
)

function addWords(weights: Map<string, number>, text: string, weight: number) {
  for (const { segment, isWordLike } of segmenter.segment(normalize(text))) {
    if (!isWordLike || segment.length < 2 || common.has(segment)) continue
    if (/\p{L}/u.test(segment)) weights.set(segment, weight)
  }
}

function terms(ticket: SimilarityQuery) {
  const weights = new Map<string, number>()
  const { content } = parseNotes(ticket.notes)
  addWords(weights, content, 1)
  addWords(weights, ticket.title, 2)
  for (const tag of detectedTags(ticket.title + ' ' + content)) weights.set(normalize(tag), 3)
  for (const tag of ticket.tags) weights.set(normalize(tag.trim()), 4)
  return weights
}

function relevance(query: Map<string, number>, other: Ticket) {
  let score = 0
  for (const [term, weight] of terms(other)) score += weight * (query.get(term) ?? 0)
  return { other, score }
}

/** Match a shared tag or several specific words, with newer decisions first on ties. */
export function findSimilar(ticket: SimilarityQuery, all: Ticket[]): Ticket[] {
  const query = terms(ticket)
  if (!query.size) return []
  return all
    .filter((other) => other.id !== ticket.id && other.decision && other.sample === !!ticket.sample)
    .map((other) => relevance(query, other))
    .filter(({ score }) => score >= 6)
    .sort((a, b) => b.score - a.score || b.other.updatedAt.localeCompare(a.other.updatedAt))
    .slice(0, 3)
    .map(({ other }) => other)
}
