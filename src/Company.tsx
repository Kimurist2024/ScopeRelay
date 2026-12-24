import { Building2 } from 'lucide-react'
import type { Ticket } from '../shared/model'

// Small identity marks for the fictional customers in the example workspace.
const marks: Record<number, [string, string]> = {
  12: ['#4558cf', 'M12 0l2.3 8.2L23 5l-6.1 7 6.1 7-8.7-3.2L12 24l-2.3-8.2L1 19l6.1-7L1 5l8.7 3.2z'],
  11: ['#159f83', 'M9 2a3 3 0 0 1 6 0v7h7a3 3 0 0 1 0 6h-7v7a3 3 0 0 1-6 0v-7H2a3 3 0 0 1 0-6h7z'],
  10: ['#563eb4', 'M2 3h20l-4 5H2zm0 7h15l-4 5H2zm0 7h10l-4 5H2z'],
  9: ['#1174c9', 'M1 12l6-6v14H1zm8-6 6-4v18H9zm8 4 6-4v14h-6z'],
  8: ['#ea653a', 'M12 1l11 11-11 11L1 12zm0 6-5 5 5 5 5-5z'],
  7: ['#34765d', 'M12 1l8 10h-4l7 8h-9v4h-4v-4H1l7-8H4z'],
  6: ['#288d7f', 'M2 12a10 10 0 1 1 20 0v10H12A10 10 0 0 1 2 12zm5 0a5 5 0 1 0 10 0 5 5 0 1 0-10 0'],
  5: ['#a64e80', 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z'],
  4: ['#417cbb', 'M2 2a20 20 0 0 1 20 20h-5A15 15 0 0 0 2 7zm0 8a12 12 0 0 1 12 12H9a7 7 0 0 0-7-7z'],
  3: ['#cf6f27', 'M12 1 23 21h-6l-5-10-5 10H1z'],
}

export function Company({ item }: { item: Ticket }) {
  const mark = item.sample && marks[item.id]
  return (
    <span className="company">
      {mark ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={mark[1]} fill={mark[0]} fillRule="evenodd" />
        </svg>
      ) : (
        <Building2 />
      )}
      <span>{item.company}</span>
    </span>
  )
}
