import { useState } from 'react'
import type { Ticket } from '../shared/model'
import { brief } from '../shared/brief'
import { Modal, CopyButton } from './Modal'
import { Form } from './Form'
import { ticketNo } from './common'

type Props = { item: Ticket; close: () => void }

export function Share({ item, close }: Props) {
  const [text, setText] = useState(brief(item))
  return (
    <Modal title="Share with your team" close={close}>
      <div className="fields">
        <p>
          Review the customer details and remove any sensitive information before pasting this into team
          chat.
        </p>
        <label>
          Internal message
          <textarea value={text} rows={10} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="between">
          <small>Links only work on this device.</small>
          <CopyButton value={text} label="Copy message" />
        </div>
      </div>
    </Modal>
  )
}

export type CommentAction = 'ask' | 'answer' | 'reopen'

type CommentProps = Props & { action: CommentAction; send: (comment: string) => Promise<void> }

export function CommentForm({ action, item, send, close }: CommentProps) {
  const [comment, setComment] = useState('')
  const question = item.history.findLast((h) => h.kind === 'ask')?.comment || ''
  const [title, label, caption, submit] = {
    ask: [
      'Ask a question',
      'Question for the requester',
      'What information would help you decide?',
      'Save question',
    ],
    answer: ['Add information', 'Additional information', question, 'Save answer'],
    reopen: [
      'Reopen request',
      'Reason to reopen',
      'The previous decision will remain in Activity.',
      'Reopen',
    ],
  }[action]
  return (
    <Form title={title} submit={submit} close={close} save={() => send(comment)}>
      <small>
        {ticketNo(item.id)} · {item.company}
      </small>
      <p className="pre">{caption}</p>
      <label>
        {label}
        <textarea
          required
          autoFocus
          rows={4}
          maxLength={2000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      <small>Saved locally. Use Share to send a message to your team.</small>
    </Form>
  )
}
