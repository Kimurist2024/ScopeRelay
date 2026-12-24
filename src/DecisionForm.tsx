import { useState } from 'react'
import type { Ticket, Decision, Verdict } from '../shared/model'
import type { GitHubHit } from '../server/github'
import { useReply } from './useReply'
import { Badge, ticketNo } from './common'
import { Form } from './Form'

type Props = {
  item: Ticket
  ai: boolean
  source?: GitHubHit
  initialReply?: string
  send: (d: Decision) => Promise<void>
  close: () => void
}

export function DecisionForm({ item, ai, source, initialReply, send, close }: Props) {
  const [verdict, setVerdict] = useState<Verdict>()
  const [reasoning, setReasoning] = useState('')
  const [evidence, setEvidence] = useState(source?.url || '')
  const { reply, setReply, notice, loading, generate } = useReply(initialReply)
  const reference = source?.url === evidence ? source.title : undefined

  async function save() {
    if (!verdict) throw new Error('Select a decision.')
    await send({ verdict, reasoning, reply, evidence })
  }

  return (
    <Form
      wide
      title="Record decision"
      submit="Save decision"
      disabled={loading}
      save={save}
      close={close}
    >
      <div className="context">
        <small>
          {ticketNo(item.id)} · {item.company}
        </small>
        <strong>{item.title}</strong>
      </div>
      <fieldset disabled={loading}>
        <legend>Decision</legend>
        <div className="choices">
          {(['approved', 'conditional', 'declined'] as const).map((v) => (
            <label key={v}>
              <input
                type="radio"
                name="verdict"
                required
                checked={verdict === v}
                onChange={() => setVerdict(v)}
              />
              <Badge status={v} />
            </label>
          ))}
        </div>
        <label>
          Internal rationale and conditions
          <textarea
            required
            rows={3}
            maxLength={4000}
            value={reasoning}
            onChange={(e) => setReasoning(e.target.value)}
            placeholder="What is feasible, and under what conditions?"
          />
        </label>
        <label>
          Evidence link (optional)
          <input
            type="url"
            value={evidence}
            placeholder="https://"
            maxLength={2048}
            onChange={(e) => setEvidence(e.target.value)}
          />
        </label>
        <div className="note-entry">
          <div className="between">
            <label htmlFor="customer">Customer reply</label>
            {ai && (
              <button
                type="button"
                className="text"
                disabled={!verdict || !reasoning.trim() || !!reply || loading}
                onClick={() => generate(item.title, verdict, reasoning, reference)}
              >
                {loading ? 'Drafting…' : 'Draft with Ollama'}
              </button>
            )}
          </div>
          <textarea
            id="customer"
            required
            rows={4}
            maxLength={4000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="What can sales share with the customer?"
          />
          <small role="status">
            {notice || 'Copy reply includes only this field. Nothing is sent automatically.'}
          </small>
          {ai && (
            <small>
              Drafting sends the title, decision, rationale and selected reference title to local Ollama.
            </small>
          )}
        </div>
      </fieldset>
    </Form>
  )
}
