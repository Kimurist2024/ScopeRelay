import { ArrowUpRight, BookOpen, ChevronDown } from 'lucide-react'
import { findSimilar, type SimilarityQuery } from '../shared/intake'
import type { Ticket } from '../shared/model'
import { timestamp } from '../shared/dates'
import { Badge } from './common'

export function Related({
  item,
  all,
  reuse,
}: {
  item: SimilarityQuery
  all: Ticket[]
  reuse?: (text: string) => void
}) {
  const matches = findSimilar(item, all)
  if (!matches.length) return null
  return (
    <div className="related">
      <h3>
        <BookOpen />
        {item.id ? '類似の判断' : '依頼前に確認できる過去の判断'}
        <span className="count">{matches.length}</span>
      </h3>
      <div className="matches">
        {matches.map((match) => (
          <details key={match.id}>
            <summary>
              <Badge status={match.status} />
              <span>{match.title}</span>
              <ChevronDown />
            </summary>
            <div className="match-body">
              <div className="hint">
                {match.company} · {timestamp(match.updatedAt)} · {match.assignee}
              </div>
              <p className="pre">{match.decision!.reasoning}</p>
              <blockquote className="pre">{match.decision!.reply}</blockquote>
              {item.id && (
                <div className="between wrap">
                  <a className="text-btn" href={'#ticket/' + match.id}>
                    判断の詳細
                    <ArrowUpRight />
                  </a>
                  {reuse && (
                    <button className="text-btn" onClick={() => reuse(match.decision!.reply)}>
                      回答を引用して判断
                    </button>
                  )}
                </div>
              )}
            </div>
          </details>
        ))}
      </div>
    </div>
  )
}
