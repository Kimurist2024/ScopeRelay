import { ArrowDownWideNarrow, ListFilter, ChevronDown, Search } from 'lucide-react'
import type { Status } from '../shared/model'
import { labels } from './common'
import type { Filters } from './filters'

type Props = { filters: Filters; update: (change: Partial<Filters>) => void }

export function FiltersBar({ filters, update }: Props) {
  return (
    <>
      <div className="search">
        <Search />
        <input
          id="search"
          type="search"
          aria-label="Search requests"
          placeholder={filters.folder === 'library' ? 'Search decisions' : 'Search requests'}
          value={filters.query}
          onChange={(e) => update({ query: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.blur()
          }}
        />
        {!filters.query && <kbd>/</kbd>}
      </div>
      <Controls filters={filters} update={update} />
    </>
  )
}

function Controls({ filters, update }: Props) {
  const library = filters.folder === 'library'
  const choices: Status[] = library
    ? ['approved', 'conditional', 'declined']
    : ['pending', 'reviewing', 'needs_info']
  const order = {
    default: library ? 'Decision date' : 'Due date',
    recent: 'Newest first',
    value: 'Deal value',
  }
  return (
    <div className="filters">
      {filters.folder !== 'waiting' && (
        <label>
          <ListFilter />
          {filters.status ? labels[filters.status] : 'All statuses'}
          <ChevronDown />
          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => update({ status: e.target.value as Filters['status'] })}
          >
            <option value="">All statuses</option>
            {choices.map((s) => (
              <option value={s} key={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        <ArrowDownWideNarrow />
        {order[filters.sort]}
        <select
          aria-label="Sort by"
          value={filters.sort}
          onChange={(e) => update({ sort: e.target.value as Filters['sort'] })}
        >
          {Object.entries(order).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
