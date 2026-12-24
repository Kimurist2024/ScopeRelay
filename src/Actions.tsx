import { useState } from 'react'
import { Play, RotateCcw, MessageSquarePlus, Check } from 'lucide-react'
import type { Ticket } from '../shared/model'
import { Alert } from './common'
import { CopyButton } from './Modal'
import { errorText } from './api'
import type { CommentAction } from './Handoff'

type Props = {
  item: Ticket
  open: (action: CommentAction | 'decide') => void
  start: () => Promise<void>
}

function Buttons({ item, open, start }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function review() {
    setBusy(true)
    try {
      await start()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  if (item.decision)
    return (
      <>
        <button className="secondary" onClick={() => open('reopen')}>
          <RotateCcw />
          Reopen
        </button>
        <CopyButton value={item.decision.reply} />
      </>
    )
  if (item.status === 'needs_info')
    return (
      <button className="primary" onClick={() => open('answer')}>
        Add information
      </button>
    )

  return (
    <>
      <Alert message={error} />
      {item.status === 'pending' && (
        <button className="plain" disabled={busy} onClick={review}>
          <Play />
          Start review
        </button>
      )}
      <button className="secondary" disabled={busy} onClick={() => open('ask')}>
        <MessageSquarePlus />
        Ask a question
      </button>
      <button className="primary" disabled={busy} onClick={() => open('decide')}>
        <Check />
        Record decision
      </button>
    </>
  )
}

export function Actions(props: Props) {
  return (
    <footer className="actions">
      <Buttons {...props} />
    </footer>
  )
}
