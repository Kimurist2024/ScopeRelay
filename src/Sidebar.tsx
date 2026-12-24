import {
  AlarmClock,
  BookOpen,
  HelpCircle,
  Inbox,
  MessageCircleQuestion,
  SquarePen,
  FlaskConical,
  ChartNoAxesColumn,
  PanelLeftClose,
} from 'lucide-react'
import { Avatar } from './common'
import { belongs, headings, type Folder } from './filters'
import type { Workspace } from './useWorkspace'

const folders = { board: Inbox, soon: AlarmClock, waiting: MessageCircleQuestion, library: BookOpen }
export type Overlay = 'create' | 'help' | 'samples' | 'insights'
type Props = { board: Workspace; open: (name: Overlay) => void; collapse: () => void }

export function Sidebar({ board, open, collapse }: Props) {
  const { filters, items, navigate } = board
  const owners = new Map<string, number>()
  for (const t of items) {
    if (!t.decision) owners.set(t.assignee, (owners.get(t.assignee) ?? 0) + 1)
  }

  function folderButton(folder: Folder) {
    const Icon = folders[folder]
    const count = items.filter((t) => belongs(t, folder)).length
    return (
      <button
        key={folder}
        aria-pressed={!filters.owner && filters.folder === folder}
        onClick={() => navigate(folder)}
      >
        <Icon />
        {headings[folder]}
        <span>{count}</span>
      </button>
    )
  }

  return (
    <aside className="sidebar" aria-label="Workspace">
      <div className="brand">
        <img src="/mark.svg" alt="" width={23} height={23} />
        ScopeRelay
        <button className="icon" aria-label="Close sidebar" onClick={collapse} title="Close sidebar">
          <PanelLeftClose />
        </button>
      </div>
      <button className="compose secondary" aria-keyshortcuts="N" onClick={() => open('create')}>
        <SquarePen />
        New request<kbd aria-hidden="true">N</kbd>
      </button>
      <nav aria-label="Requests">
        {(Object.keys(folders) as Folder[]).map(folderButton)}
        <button onClick={() => open('insights')}>
          <ChartNoAxesColumn />
          Insights
        </button>
      </nav>
      {owners.size > 0 && (
        <nav aria-label="Engineers">
          <h2>Engineers</h2>
          {Array.from(owners)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([name, count]) => (
              <button
                key={name}
                aria-pressed={filters.owner === name}
                onClick={() => navigate('board', name)}
              >
                <Avatar name={name} />
                <b title={name}>{name}</b>
                <span>{count}</span>
              </button>
            ))}
        </nav>
      )}
      <nav aria-label="Workspace settings">
        {!!board.sampleCount && (
          <button onClick={() => open('samples')}>
            <FlaskConical />
            Sample data<span>{board.hidden ? 'Off' : 'On'}</span>
          </button>
        )}
        <button onClick={() => open('help')}>
          <HelpCircle />
          Help & shortcuts<kbd aria-hidden="true">?</kbd>
        </button>
      </nav>
    </aside>
  )
}
