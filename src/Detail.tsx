import { useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CircleHelp,
  CircleDot,
  ExternalLink,
  FileText,
  GitPullRequest,
  History,
  Share2,
  MessageCircleQuestion,
  MessagesSquare,
  Pencil,
  Play,
  RotateCcw,
  Search,
  Send,
  SquarePen,
  Tag,
  Wallet,
} from 'lucide-react'
import type { Ticket, Change } from '../shared/model'
import type { GitHubHit } from '../server/github'
import { brief, latestReopenReason } from '../shared/brief'
import { Related } from './Related'
import { timestamp } from '../shared/dates'
import { Modal, Alert, api, Avatar, Badge, CopyButton, Due, errorText, ticketNo, yen } from './common'
import { CommentForm, DecisionForm, RequestForm } from './forms'

export function GitMark() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M8.5 20.5c-3 1-3-1.6-4.8-2.3M8.5 22v-3.2c0-.9.3-1.6.9-2-4.2-.6-7-2.5-7-7a6 6 0 0 1 1.8-4.2A5 5 0 0 1 4.4 2c1.4 0 3.1 1 4.1 1.7a14 14 0 0 1 7 0c1-.7 2.7-1.7 4.1-1.7a5 5 0 0 1 .2 3.6 6 6 0 0 1 1.8 4.2c0 4.5-2.8 6.4-7 7 .6.4.9 1.1.9 2V22" />
    </svg>
  )
}
function GitHubSearch({ item, pick }: { item: Ticket; pick?: (h: GitHubHit) => void }) {
  const [repo, setRepo] = useState(item.repository)
  const [query, setQuery] = useState(item.tags[0] || '')
  const [busy, setBusy] = useState(false)
  const [hits, setHits] = useState<GitHubHit[]>()
  const [error, setError] = useState('')
  async function search() {
    setError('')
    setBusy(true)
    setHits(undefined)
    try {
      setHits(await api<GitHubHit[]>('github', 'POST', { repository: repo, keyword: query }))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="github-section">
      <h3>
        <GitMark />
        公開リポジトリの Issue・PR を検索
      </h3>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void search()
        }}
      >
        <label>
          リポジトリ
          <input
            required
            placeholder="owner/repo"
            maxLength={140}
            disabled={busy}
            value={repo}
            onChange={(e) => {
              setRepo(e.target.value)
              setHits(undefined)
            }}
          />
        </label>
        <label>
          検索語
          <input
            required
            maxLength={64}
            disabled={busy}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setHits(undefined)
            }}
            placeholder="SSO"
          />
        </label>
        <button className="primary" disabled={busy}>
          <Search />
          {busy ? '検索中…' : '検索'}
        </button>
      </form>
      <p className="hint">
        検索時に入力したリポジトリ名と検索語だけを GitHub に送ります。機密情報は入力しないでください。
      </p>
      <Alert message={error} />
      {hits?.length === 0 && (
        <p className="context">一致する Issue・PR はありません。別のキーワードを試してください。</p>
      )}
      {hits?.map((h) => (
        <div className="hit" key={h.url}>
          <span>
            {h.kind === 'issue' ? <CircleDot /> : <GitPullRequest />} #{h.number} · {h.state}
          </span>
          <a href={h.url} target="_blank" rel="noreferrer">
            {h.title} <ArrowUpRight />
          </a>
          {pick && (
            <button className="text-btn" onClick={() => pick(h)}>
              根拠に使う
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

function Timeline({ item }: { item: Ticket }) {
  return (
    <ol className="timeline">
      {item.history.toReversed().map((event, i) => (
        <li key={i}>
          <Avatar name={event.actor} />
          <div>
            <div>
              <strong>{event.actor}</strong>　{event.action}
            </div>
            <time dateTime={event.at}>{timestamp(event.at)}</time>
            {event.reopenReason && <p className="pre">{event.reopenReason}</p>}
            {event.comment && <p className="pre">{event.comment}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function Share({ item, close }: { item: Ticket; close: () => void }) {
  const [text, setText] = useState(brief(item))
  return (
    <Modal title="社内で共有" close={close}>
      <div className="form-stack">
        <p>チャットに貼り付ける文面を編集できます。コピー前に、顧客名や機密情報を確認してください。</p>
        <label className="field">
          社内向けメッセージ
          <textarea value={text} rows={9} onChange={(e) => setText(e.target.value)} />
        </label>
        <CopyButton value={text} label="共有文をコピー" />
        <div className="between">
          <span className="hint">同じサーバーを利用している場合のみ</span>
          <CopyButton link value={location.origin + location.pathname + '#ticket/' + item.id} />
        </div>
      </div>
    </Modal>
  )
}
type ModalType = 'share' | 'edit' | 'ask' | 'answer' | 'reopen' | 'decide'
export function Detail({
  item,
  all,
  ai,
  onSaved,
  onBack,
}: {
  item: Ticket
  all: Ticket[]
  ai: boolean
  onSaved: (ticket: Ticket) => void
  onBack: () => void
}) {
  const [tab, setTab] = useState<'main' | 'git' | 'history'>('main')
  const [modal, setModal] = useState<ModalType>()
  const [source, setSource] = useState<GitHubHit>()
  const [initialReply, setInitialReply] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => {
    setModal(undefined)
    setSource(undefined)
    setInitialReply('')
  }
  const { decision, status } = item
  const needsInfo = status === 'needs_info'
  const reopenReason = !decision && latestReopenReason(item)
  const save = async (change: Change) => {
    const saved = await api<Ticket>('tickets/' + item.id, 'PATCH', change)
    close()
    setError('')
    setTab('main')
    onSaved(saved)
  }
  const review = async () => {
    setBusy(true)
    try {
      await save({ version: item.version, type: 'review' })
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <article className="detail panel">
      <button className="text-btn back" onClick={onBack}>
        <ArrowLeft />
        一覧へ戻る
      </button>
      <div className="detail-top">
        <div className="between">
          <div className="row wrap">
            <span className="id">{ticketNo(item.id)}</span>
            <Badge status={status} />
            {item.sample && <span className="sample">サンプル</span>}
          </div>
          <div className="row">
            {!decision && (
              <button
                className="icon"
                aria-label="依頼内容を編集"
                title="依頼内容を編集"
                onClick={() => setModal('edit')}
              >
                <Pencil />
              </button>
            )}
            <button className="subtle" onClick={() => setModal('share')}>
              <Share2 />
              社内で共有
            </button>
          </div>
        </div>
        <h2>{item.title}</h2>
        <div className="company-row">
          <span>
            <Building2 />
            {item.company}
          </span>
          <span>
            <Wallet />
            {yen(item.amount)}
          </span>
        </div>
        <dl className="meta">
          <div>
            <dt>依頼者</dt>
            <dd>
              <Avatar name={item.requester} />
              {item.requester}
            </dd>
          </div>
          <div>
            <dt>技術担当</dt>
            <dd>
              <Avatar name={item.assignee} />
              {item.assignee}
            </dd>
          </div>
          <div>
            <dt>回答期限</dt>
            <dd>
              <CalendarClock />
              <Due item={item} full />
            </dd>
          </div>
        </dl>
      </div>
      <nav className="tabs" aria-label="依頼の詳細">
        <button aria-pressed={tab === 'main'} onClick={() => setTab('main')}>
          <FileText />
          {decision ? '判断内容' : '依頼内容'}
        </button>
        <button aria-pressed={tab === 'git'} onClick={() => setTab('git')}>
          <GitMark />
          GitHub
        </button>
        <button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>
          <History />
          履歴 <span className="count">{item.history.length}</span>
        </button>
      </nav>
      <div className="detail-body">
        {tab === 'history' ? (
          <Timeline item={item} />
        ) : tab === 'git' ? (
          <GitHubSearch
            item={item}
            pick={
              !decision && !needsInfo
                ? (h) => {
                    setSource(h)
                    setModal('decide')
                  }
                : undefined
            }
          />
        ) : (
          <>
            {decision && (
              <>
                <section className="answer-box">
                  <h3>
                    <MessagesSquare />
                    顧客向け回答
                  </h3>
                  <p className="pre">{decision.reply}</p>
                </section>
                <section>
                  <h3>
                    判断理由・条件 <span className="sample">社内用</span>
                  </h3>
                  <p className="pre">{decision.reasoning}</p>
                  {decision.evidence && (
                    <a className="text-btn" href={decision.evidence} target="_blank" rel="noreferrer">
                      <ExternalLink />
                      根拠のリンクを開く
                    </a>
                  )}
                </section>
              </>
            )}
            {reopenReason && (
              <section className="question-box">
                <h3>
                  <RotateCcw />
                  再検討の理由
                </h3>
                <p className="pre">{reopenReason}</p>
              </section>
            )}
            {needsInfo && (
              <section className="question-box">
                <h3>
                  <CircleHelp />
                  {item.history.findLast((h) => h.kind === 'ask')?.actor} さんからの確認事項
                </h3>
                <p className="pre">{item.history.findLast((h) => h.kind === 'ask')?.comment}</p>
              </section>
            )}
            <section>
              <h3>商談メモ</h3>
              <p className="pre notes">{item.notes}</p>
              {item.history
                .filter((h) => h.kind === 'answer')
                .map((h, i) => (
                  <p className="pre" key={i}>
                    <b>補足（{h.actor}）</b>　{h.comment}
                  </p>
                ))}
              {item.tags.length > 0 && (
                <div className="tags">
                  <Tag />
                  {item.tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              )}
            </section>
            {!decision && (
              <Related
                item={item}
                all={all}
                reuse={
                  !needsInfo
                    ? (text) => {
                        setInitialReply(text)
                        setModal('decide')
                      }
                    : undefined
                }
              />
            )}
          </>
        )}
        <Alert message={error} />
      </div>
      <footer className="detail-footer">
        <span className="hint">
          {decision ? '判断' : '更新'}　{timestamp(item.updatedAt)}
        </span>
        <div className="row wrap">
          {decision ? (
            <>
              <button className="outline" onClick={() => setModal('reopen')}>
                <RotateCcw />
                再検討
              </button>
              <CopyButton value={decision.reply} />
            </>
          ) : needsInfo ? (
            <button className="primary" onClick={() => setModal('answer')}>
              <Send />
              追加情報を回答
            </button>
          ) : (
            <>
              {status === 'pending' && (
                <button className="subtle" onClick={review} disabled={busy}>
                  <Play />
                  検討を開始
                </button>
              )}
              <button className="outline" onClick={() => setModal('ask')}>
                <MessageCircleQuestion />
                依頼者に確認
              </button>
              <button className="primary" onClick={() => setModal('decide')}>
                <SquarePen />
                判断を記録
              </button>
            </>
          )}
        </div>
      </footer>
      {modal === 'share' ? (
        <Share item={item} close={close} />
      ) : modal === 'edit' ? (
        <RequestForm
          close={close}
          item={item}
          send={(input) => save({ type: 'edit', input, version: item.version })}
        />
      ) : modal === 'decide' ? (
        <DecisionForm
          item={item}
          close={close}
          ai={ai}
          initialReply={initialReply}
          source={source}
          send={(value) => save({ version: item.version, type: 'decide', decision: value })}
        />
      ) : modal ? (
        <CommentForm
          action={modal}
          item={item}
          close={close}
          send={(comment) => save({ version: item.version, type: modal, comment })}
        />
      ) : null}
    </article>
  )
}
