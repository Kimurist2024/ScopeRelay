import { ArrowUpRight, CalendarDays, Banknote, RotateCcw, MessageCircleQuestion } from 'lucide-react'
import type { Ticket } from '../shared/model'
import { latestReopenReason } from '../shared/brief'
import { Avatar, Badge, Due, yen } from './common'
import { Company } from './Company'
import { Related } from './Related'

export function Properties({ item }: { item: Ticket }) {
  return (
    <dl className="properties">
      <dt>Status</dt>
      <dd>
        <Badge status={item.status} />
      </dd>
      <dt>Customer</dt>
      <dd>
        <Company item={item} />
      </dd>
      <dt>Engineer</dt>
      <dd>
        <Avatar name={item.assignee} />
        {item.assignee}
      </dd>
      <dt>Requested by</dt>
      <dd>
        <Avatar name={item.requester} />
        {item.requester}
      </dd>
      <dt>Due date</dt>
      <dd>
        <CalendarDays />
        <Due item={item} full />
      </dd>
      <dt>Deal value</dt>
      <dd>
        <Banknote />
        {yen(item.amount)}
      </dd>
    </dl>
  )
}

function DecisionSummary({ decision }: { decision: NonNullable<Ticket['decision']> }) {
  return (
    <>
      <section className="reply">
        <h3>Customer reply</h3>
        <p className="pre">{decision.reply}</p>
      </section>
      <section>
        <h3>Internal rationale</h3>
        <p className="pre">{decision.reasoning}</p>
        {decision.evidence && (
          <a href={decision.evidence} target="_blank" rel="noreferrer">
            Open evidence
            <ArrowUpRight />
          </a>
        )}
      </section>
    </>
  )
}

function Pending({ item }: { item: Ticket }) {
  const reason = latestReopenReason(item)
  const question = item.status === 'needs_info' && item.history.findLast((h) => h.kind === 'ask')
  return (
    <>
      {reason && (
        <section>
          <h3>
            <RotateCcw />
            Reason for reopening
          </h3>
          <p className="pre">{reason}</p>
        </section>
      )}
      {question && (
        <section className="question">
          <h3>
            <MessageCircleQuestion />
            Question from {question.actor}
          </h3>
          <p className="pre">{question.comment}</p>
        </section>
      )}
    </>
  )
}

type Props = { item: Ticket; all: Ticket[]; reuse?: (reply: string) => void }

export function Overview({ item, all, reuse }: Props) {
  const answers = item.history.filter((h) => h.kind === 'answer')
  return (
    <>
      {item.decision ? <DecisionSummary decision={item.decision} /> : <Pending item={item} />}
      <section>
        <h3>Meeting notes</h3>
        <p className="pre">{item.notes}</p>
        {item.tags.length > 0 && (
          <div className="tags">
            {item.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        )}
      </section>
      {answers.map((entry, i) => (
        <section key={i}>
          <h3>Follow-up from {entry.actor}</h3>
          <p className="pre">{entry.comment}</p>
        </section>
      ))}
      {!item.decision && <Related item={item} all={all} reuse={reuse} />}
    </>
  )
}
