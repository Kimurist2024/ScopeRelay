import { useEffect, useRef } from 'react'
import { RefreshCw, PanelLeftOpen } from 'lucide-react'
import { FiltersBar } from './FiltersBar'
import type { Ticket } from '../shared/model'
import { shortDate } from '../shared/dates'
import { Company } from './Company'
import { Badge, Due, ticketNo } from './common'
import { headings } from './filters'
import type { Workspace } from './useWorkspace'

type Props = { board: Workspace; expand: () => void }

function Row({ item, active, pick }: { item: Ticket; active: boolean; pick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [active])
  return (
    <button ref={ref} className="request-row" aria-current={active} onClick={pick}>
      <div className="between">
        <Company item={item} />
        {item.decision ? <time>{shortDate(item.updatedAt)}</time> : <Due item={item} />}
      </div>
      <strong title={item.title}>{item.title}</strong>
      <div className="row-meta">
        <Badge status={item.status} />
        <span>{ticketNo(item.id)}</span>
        <span>{item.assignee}</span>
      </div>
    </button>
  )
}

export function Inbox({ board, expand }: Props) {
  const { filters, update, list, current } = board
  return (
    <section className="queue" aria-label="Request list">
      <div className="bar">
        <button className="icon expand" aria-label="Open sidebar" onClick={expand}>
          <PanelLeftOpen />
        </button>
        <h1>{filters.owner || headings[filters.folder]}</h1>
        <span className="count">{list.length}</span>
        <button
          className="icon reload"
          title="Refresh"
          aria-label="Refresh"
          onClick={() => board.refresh()}
        >
          <RefreshCw />
        </button>
      </div>
      <FiltersBar filters={filters} update={update} />
      <div className="rows">
        {list.map((item) => (
          <Row key={item.id} item={item} active={item === current} pick={() => board.select(item.id)} />
        ))}
        {!list.length && (
          <div className="empty">
            <p>No requests in this view.</p>
            {(filters.query || filters.status || filters.owner) && (
              <button className="text" onClick={() => board.navigate(filters.folder)}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
