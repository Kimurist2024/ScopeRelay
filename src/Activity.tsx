import type { Ticket } from '../shared/model'
import { timestamp } from '../shared/dates'
import { Avatar } from './common'

export function Activity({ item }: { item: Ticket }) {
  return (
    <ol className="activity">
      {item.history.toReversed().map((event, i) => (
        <li key={i}>
          <Avatar name={event.actor} />
          <div>
            <strong>{event.actor}</strong> {event.action}
            <time dateTime={event.at}>{timestamp(event.at)}</time>
            {event.reopenReason && <p className="pre">{event.reopenReason}</p>}
            {event.comment && <p className="pre">{event.comment}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}
