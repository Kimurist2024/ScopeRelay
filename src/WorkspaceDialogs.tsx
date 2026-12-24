import { useState } from 'react'
import { Alert } from './common'
import { Modal } from './Modal'
import { averageTime, belongs } from './filters'
import { errorText } from './api'
import type { Workspace } from './useWorkspace'

type Props = { close: () => void; board: Workspace }

export function Samples({ board, close }: Props) {
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  async function clear() {
    try {
      await board.clearSamples()
      close()
    } catch (e) {
      setError(errorText(e))
    }
  }
  function toggle() {
    board.showExamples(board.hidden)
    board.navigate('board')
    close()
  }
  return (
    <Modal title="Sample data" close={close}>
      <div className="fields">
        <Alert message={error} />
        {confirm ? (
          <>
            <p>
              This deletes all {board.sampleCount} sample requests, including any you edited. You cannot
              undo this. Your own requests will stay.
            </p>
            <button className="danger" onClick={clear}>
              Delete {board.sampleCount} samples
            </button>
            <button className="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <p>
              Explore the workflow with {board.sampleCount} fictional requests. Edited samples stay in
              the sample set. Use New request for your own work.
            </p>
            <button className="secondary" onClick={toggle}>
              {board.hidden ? 'Show samples' : 'Hide samples'}
            </button>
            <button className="plain" onClick={() => setConfirm(true)}>
              Delete samples…
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}

export function Help({ close }: Pick<Props, 'close'>) {
  return (
    <Modal title="Help & shortcuts" close={close}>
      <div className="fields">
        <p>
          Paste meeting notes into a new request. Use Fill from notes to suggest a customer, deadline,
          and owner. Check related decisions before asking an engineer.
        </p>
        <p>
          Use Share to copy a message for your team. Record the decision with a separate customer reply.
          Copy reply leaves out your internal rationale.
        </p>
        <p>Data stays on this device. There is no sign-in, device sync or automatic messaging.</p>
        <dl className="summary">
          <dt>New request</dt>
          <dd>
            <kbd>N</kbd>
          </dd>
          <dt>Search this view</dt>
          <dd>
            <kbd>/</kbd>
          </dd>
          <dt>Next or previous request</dt>
          <dd>
            <kbd>J</kbd> <kbd>K</kbd>
          </dd>
          <dt>Help & shortcuts</dt>
          <dd>
            <kbd>?</kbd>
          </dd>
        </dl>
      </div>
    </Modal>
  )
}

export function Insights({ board, close }: Props) {
  const { items } = board
  return (
    <Modal title="Insights" close={close}>
      <div className="fields">
        <dl className="summary">
          <dt>Open requests</dt>
          <dd>{items.filter((t) => !t.decision).length}</dd>
          <dt>Due by tomorrow or overdue</dt>
          <dd>{items.filter((t) => belongs(t, 'soon')).length}</dd>
          <dt>Decisions recorded</dt>
          <dd>{items.filter((t) => t.decision).length}</dd>
          <dt>Average decision time</dt>
          <dd>{averageTime(items)}</dd>
        </dl>
        <p>
          Decision time runs from request creation to the latest decision. Reopened requests are excluded
          until a new decision is recorded.
        </p>
        {items.some((t) => t.sample) && (
          <small>Includes samples. Hide them to view your own results.</small>
        )}
      </div>
    </Modal>
  )
}
