import { useState } from 'react'
import { ArrowLeft, Pencil, Share, ChevronRight } from 'lucide-react'
import type { Ticket, Update } from '../shared/model'
import type { GitHubHit } from '../server/github'
import { Activity } from './Activity'
import { api } from './api'
import { ticketNo } from './common'
import { Actions } from './Actions'
import { CopyButton } from './Modal'
import { Overview, Properties } from './Overview'
import { Share as ShareForm, CommentForm, type CommentAction } from './Handoff'
import { RequestForm } from './RequestForm'
import { DecisionForm } from './DecisionForm'
import { GitHubSearch } from './GitHubSearch'

type Props = {
  item: Ticket
  all: Ticket[]
  ai: boolean
  saved: (ticket: Ticket) => void
  back: () => void
}
type Panel = { name: 'edit' | 'share' | CommentAction | 'decide'; source?: GitHubHit; reply?: string }
type Tab = 'Overview' | 'Activity' | 'GitHub'

export function Detail({ item, all, ai, saved, back }: Props) {
  const [tab, setTab] = useState<Tab>('Overview')
  const [panel, setPanel] = useState<Panel>()
  const close = () => setPanel(undefined)
  const canDecide = !item.decision && item.status !== 'needs_info'
  const link = location.origin + location.pathname + '#ticket/' + item.id
  async function save(change: Update) {
    const result = await api<Ticket>('tickets/' + item.id, 'PATCH', { ...change, version: item.version })
    close()
    setTab('Overview')
    saved(result)
  }
  function dialog() {
    if (!panel) return null
    const props = { item, close }
    const { name } = panel
    if (name === 'share') return <ShareForm {...props} />
    if (name === 'edit')
      return <RequestForm {...props} send={(input) => save({ type: 'edit', input })} />
    if (name === 'decide')
      return (
        <DecisionForm
          {...props}
          ai={ai}
          source={panel.source}
          initialReply={panel.reply}
          send={(decision) => save({ type: 'decide', decision })}
        />
      )
    return <CommentForm {...props} action={name} send={(comment) => save({ type: name, comment })} />
  }

  return (
    <article className="detail">
      <div className="bar detail-bar">
        <button className="icon mobile" aria-label="Back to requests" onClick={back}>
          <ArrowLeft />
        </button>
        <span className="crumb">{item.decision ? 'Decisions' : 'Requests'}</span>
        <ChevronRight className="crumb" />
        <span>{ticketNo(item.id)}</span>
        {item.sample && <small className="sample">Sample</small>}
        <div className="tools">
          {!item.decision && (
            <button
              className="icon"
              aria-label="Edit request"
              title="Edit request"
              onClick={() => setPanel({ name: 'edit' })}
            >
              <Pencil />
            </button>
          )}
          <CopyButton link value={link} />
          <button className="secondary" onClick={() => setPanel({ name: 'share' })}>
            <Share />
            Share
          </button>
        </div>
      </div>
      <div className="reader">
        <div className="document">
          <h2>{item.title}</h2>
          <Properties item={item} />
          <nav className="tabs" aria-label="Request details">
            {(['Overview', 'Activity', 'GitHub'] as const).map((name) => (
              <button key={name} aria-pressed={name === tab} onClick={() => setTab(name)}>
                {name}
                {name === 'Activity' && <span className="count">{item.history.length}</span>}
              </button>
            ))}
          </nav>
          {tab === 'Overview' && (
            <Overview
              item={item}
              all={all}
              reuse={canDecide ? (reply) => setPanel({ name: 'decide', reply }) : undefined}
            />
          )}
          {tab === 'Activity' && <Activity item={item} />}
          {tab === 'GitHub' && (
            <GitHubSearch
              item={item}
              pick={canDecide ? (source) => setPanel({ name: 'decide', source }) : undefined}
            />
          )}
        </div>
      </div>
      <Actions item={item} open={(name) => setPanel({ name })} start={() => save({ type: 'review' })} />
      {dialog()}
    </article>
  )
}
