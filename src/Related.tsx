import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import type { Ticket } from '../shared/model'
import { findSimilar, type SimilarityQuery } from '../shared/intake'
import { shortDate } from '../shared/dates'
import { Badge } from './common'

type SuggestionProps = { title: string; notes: string; tags: string; all: Ticket[] }

export function Suggestions({ title, notes, tags, all }: SuggestionProps) {
  const [query, setQuery] = useState<SimilarityQuery>()
  useEffect(() => {
    const timer = setTimeout(
      () =>
        setQuery({
          title,
          notes,
          tags: tags
            .split(/[,、，]/)
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      250,
    )
    return () => clearTimeout(timer)
  }, [title, notes, tags])
  return query ? <Related item={query} all={all} /> : null
}

type Props = { item: SimilarityQuery; all: Ticket[]; reuse?: (reply: string) => void }

export function Related({ item, all, reuse }: Props) {
  const matches = findSimilar(item, all)
  if (!matches.length) return null
  return (
    <section>
      <h3>
        Related decisions <span className="count">{matches.length}</span>
      </h3>
      <div className="matches">
        {matches.map((match) => (
          <Match key={match.id} ticket={match} preview={!item.id} reuse={reuse} />
        ))}
      </div>
    </section>
  )
}

type MatchProps = { ticket: Ticket; preview: boolean; reuse?: Props['reuse'] }

function Match({ ticket, preview, reuse }: MatchProps) {
  const { decision } = ticket
  if (!decision) return null
  return (
    <details>
      <summary>
        <div>
          <strong>{ticket.title}</strong>
          <small>
            {ticket.company} · {shortDate(ticket.updatedAt)}
          </small>
        </div>
        <Badge status={ticket.status} />
        <ChevronDown />
      </summary>
      <div className="match-body">
        <p className="pre">{decision.reasoning}</p>
        <blockquote className="pre">{decision.reply}</blockquote>
        {!preview && (
          <div className="between">
            <a href={'#ticket/' + ticket.id}>
              View decision <ArrowUpRight />
            </a>
            {reuse && (
              <button className="secondary" onClick={() => reuse(decision.reply)}>
                Use reply
              </button>
            )}
          </div>
        )}
      </div>
    </details>
  )
}
