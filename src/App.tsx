import { useState } from 'react'
import { Plus } from 'lucide-react'
import { api } from './api'
import type { Ticket } from '../shared/model'
import { Sidebar, type Overlay } from './Sidebar'
import { Help, Insights, Samples } from './WorkspaceDialogs'
import { Inbox } from './Inbox'
import { Detail } from './Detail'
import { RequestForm } from './RequestForm'
import { useWorkspace } from './useWorkspace'
import { useShortcuts } from './useShortcuts'

export function App() {
  const board = useWorkspace()
  const [overlay, setOverlay] = useState<Overlay>()
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const close = () => setOverlay(undefined)
  const dismiss = () => setDrawer(false)
  function open(name: Overlay) {
    dismiss()
    setOverlay(name)
  }
  function expand() {
    if (matchMedia('(max-width: 1050px)').matches) setDrawer(true)
    else setCollapsed(false)
  }
  function collapse() {
    if (drawer) dismiss()
    else setCollapsed(true)
  }
  useShortcuts(board, open, dismiss)
  const selected = board.current?.id === board.selected
  const classes = ['workspace', selected && 'reading', collapsed && 'collapsed', drawer && 'drawer']
  if (board.loading) return <div className="empty">Loading requests…</div>

  return (
    <div className={classes.filter(Boolean).join(' ')}>
      {drawer && <button className="scrim" aria-label="Dismiss menu" onClick={dismiss} />}
      <Sidebar
        board={{
          ...board,
          navigate: (folder, owner) => {
            board.navigate(folder, owner)
            dismiss()
          },
        }}
        open={open}
        collapse={collapse}
      />
      <main>
        <Inbox board={board} expand={expand} />
        {board.current ? (
          <Detail
            key={board.current.id}
            item={board.current}
            all={board.items}
            ai={board.ai}
            saved={board.saved}
            back={() => board.select(0)}
          />
        ) : (
          <div className="empty placeholder">
            <p>Select a request or create one to get started.</p>
            <button className="secondary" onClick={() => open('create')}>
              <Plus />
              New request
            </button>
          </div>
        )}
      </main>
      <button className="primary quick-add" onClick={() => open('create')}>
        <Plus />
        New request
      </button>
      {overlay === 'create' && (
        <RequestForm
          all={board.items}
          close={close}
          send={async (input) => {
            board.saved(await api<Ticket>('tickets', 'POST', input))
            close()
          }}
        />
      )}
      {overlay === 'samples' && <Samples board={board} close={close} />}
      {overlay === 'help' && <Help close={close} />}
      {overlay === 'insights' && <Insights board={board} close={close} />}
      {board.error && (
        <div className="toast" role="alert">
          {board.error}
          <button onClick={() => board.refresh(true)}>Retry</button>
        </div>
      )}
      {!board.error && board.notice && (
        <div className="toast" role="status">
          {board.notice}
        </div>
      )}
    </div>
  )
}
