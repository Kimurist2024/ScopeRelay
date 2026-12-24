import { useEffect, useState } from 'react'
import { Related } from './Related'
import type { FormEvent, ReactNode } from 'react'
import { ArrowRight, Check, FileInput, Sparkles, WandSparkles } from 'lucide-react'
import type { RequestInput, Ticket, Decision, Verdict } from '../shared/model'
import { extractNotes } from '../shared/intake'
import { localDay } from '../shared/dates'
import { Alert, Modal, api, errorText, labels, ticketNo } from './common'

export type Close = () => void
function Footer({
  save,
  busy,
  close,
  children,
}: {
  save: string
  busy: boolean
  close: Close
  children?: ReactNode
}) {
  return (
    <div className="modal-footer">
      <button type="button" className="outline" onClick={close}>
        キャンセル
      </button>
      <button className="primary" disabled={busy}>
        {children}
        {busy ? '保存中…' : save}
      </button>
    </div>
  )
}
function useSubmit(send: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await send()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, submit }
}
const example = `顧客：株式会社ハルカ商事
要望：売上レポートをCSVで毎月出力したい
現在は管理画面の数値を月末に手入力している。店舗ごとに絞り込めるかも確認したい。
案件規模：600万円
回答期限：明日
依頼者：佐藤 美咲
技術担当：鈴木 健太`
const blank: RequestInput = {
  company: '',
  title: '',
  requester: '',
  assignee: '',
  amount: null,
  notes: '',
  due: '',
  tags: [],
  repository: '',
}

function parseTags(tags: string) {
  return tags
    .split(/[,、，]/)
    .map((t) => t.trim())
    .filter(Boolean)
}

function PreviousDecisions({
  title,
  notes,
  tags,
  all,
}: {
  title: string
  notes: string
  tags: string
  all: Ticket[]
}) {
  const [query, setQuery] = useState<{ title: string; notes: string; tags: string[] }>()
  useEffect(() => {
    const timer = setTimeout(() => setQuery({ title, notes, tags: parseTags(tags) }), 250)
    return () => clearTimeout(timer)
  }, [title, notes, tags])
  return query ? <Related item={query} all={all} /> : null
}

export function RequestForm({
  item,
  all,
  send,
  close,
}: {
  item?: Ticket
  all?: Ticket[]
  send: (input: RequestInput) => Promise<void>
  close: Close
}) {
  const [data, setData] = useState<RequestInput>(item ?? blank)
  const [tags, setTags] = useState(data.tags.join(', '))
  const [extracted, setExtracted] = useState('')
  const { busy, error, submit } = useSubmit(async () => {
    const { title, company, requester, assignee, due, amount, notes, repository } = data
    await send({
      title,
      company,
      requester,
      assignee,
      due,
      amount,
      notes,
      repository,
      tags: parseTags(tags),
    })
  })
  function extract(notes: string) {
    const fields = extractNotes(notes, localDay())
    const merged = { ...data, notes }
    let count = 0
    for (const [key, val] of Object.entries(fields)) {
      if (key === 'tags') {
        if (!tags.trim() && fields.tags) {
          setTags(fields.tags.join(', '))
          count++
        }
      } else if (!merged[key as keyof RequestInput] && merged[key as keyof RequestInput] !== 0) {
        Object.assign(merged, { [key]: val })
        count++
      }
    }
    setData(merged)
    setExtracted(
      count
        ? `空欄を${count}項目補完しました。内容をご確認ください。`
        : '補完できる空欄がありません。顧客：〇〇 のように1行ずつ入力できます。',
    )
  }
  function field(
    key: 'title' | 'company' | 'requester' | 'assignee' | 'due' | 'repository',
    label: string,
    placeholder = '',
    limit = 120,
  ) {
    return (
      <label>
        {label}
        <input
          type={key === 'due' ? 'date' : 'text'}
          value={data[key]}
          placeholder={placeholder}
          maxLength={limit}
          required={key !== 'repository'}
          onChange={(e) => setData({ ...data, [key]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <Modal wide title={item ? '依頼内容を編集' : '技術判断を依頼'} close={close}>
      <form onSubmit={submit}>
        <div className="form-stack">
          <div className="field">
            <div className="between">
              <label htmlFor="notes">商談メモ</label>
              {!data.notes && !item && (
                <button type="button" className="text-btn" onClick={() => extract(example)}>
                  <FileInput />
                  入力例を試す
                </button>
              )}
            </div>
            <textarea
              id="notes"
              rows={4}
              required
              placeholder={
                '商談メモを貼り付けてください。例：\n顧客：〇〇株式会社\n要望：SAML認証を導入したい\n回答期限：明日'
              }
              value={data.notes}
              maxLength={10000}
              onChange={(e) => {
                setData({ ...data, notes: e.target.value })
                setExtracted('')
              }}
            />
            <div className="wrap between">
              <span className="hint" role="status">
                {extracted || '入力済みの項目は上書きしません。'}
              </span>
              <button
                type="button"
                className="text-btn"
                onClick={() => extract(data.notes)}
                disabled={!data.notes.trim()}
              >
                <WandSparkles />
                メモから補完
              </button>
            </div>
          </div>
          {field('title', '判断してほしいこと', '例：SAML認証に対応できるか')}
          {all && <PreviousDecisions title={data.title} notes={data.notes} tags={tags} all={all} />}
          <div className="pair">
            {field('company', '顧客名', '株式会社〇〇')}
            {field('due', '回答期限')}
            {field('requester', '依頼者', '営業担当者の名前', 60)}
            {field('assignee', '技術担当', '判断する人の名前', 60)}
            <label>
              案件金額（円・任意）
              <input
                type="number"
                min="0"
                step="1"
                max="9007199254740991"
                placeholder="例：6000000"
                value={data.amount ?? ''}
                onChange={(e) =>
                  setData({ ...data, amount: e.target.value === '' ? null : Number(e.target.value) })
                }
              />
            </label>
            <label>
              タグ（任意・カンマ区切り）
              <input
                value={tags}
                placeholder="例：認証, SSO"
                onChange={(e) => setTags(e.target.value)}
              />
            </label>
          </div>
          {field('repository', '公開 GitHub リポジトリ（任意）', 'owner/repo', 140)}
          <Alert message={error} />
        </div>
        <Footer busy={busy} save={item ? '変更を保存' : '依頼を作成'} close={close}>
          <ArrowRight />
        </Footer>
      </form>
    </Modal>
  )
}

type Action = 'ask' | 'answer' | 'reopen'
export function CommentForm({
  action,
  send,
  item,
  close,
}: {
  action: Action
  item: Ticket
  send: (text: string) => Promise<void>
  close: Close
}) {
  const [text, setText] = useState('')
  const [heading, caption, actionLabel] = {
    ask: ['依頼者に確認', '判断に必要な情報を具体的に伝えましょう。', '確認事項を記録'],
    answer: [
      '追加情報を回答',
      item.history.findLast((h) => h.kind === 'ask')?.comment || '',
      '回答を記録',
    ],
    reopen: ['再検討を依頼', '前回の判断は履歴に残り、回答ライブラリから外れます。', '再検討を依頼'],
  }[action]
  const { busy, error, submit } = useSubmit(() => send(text))
  return (
    <Modal title={heading} close={close}>
      <form onSubmit={submit}>
        <div className="form-stack">
          <p className="context">
            {item.company} · {ticketNo(item.id)}
          </p>
          <p className="pre">{caption}</p>
          <label>
            {action === 'ask' ? '確認事項' : action === 'answer' ? '補足情報' : '再検討の理由'}
            <textarea
              required
              autoFocus
              rows={4}
              value={text}
              maxLength={2000}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <span className="hint">このボードに記録されます。外部への通知はありません。</span>
          <Alert message={error} />
        </div>
        <Footer busy={busy} save={actionLabel} close={close} />
      </form>
    </Modal>
  )
}

export function DecisionForm({
  item,
  ai,
  source,
  initialReply,
  send,
  close,
}: {
  item: Ticket
  ai: boolean
  source?: { url: string; title: string }
  initialReply?: string
  send: (d: Decision) => Promise<void>
  close: Close
}) {
  const [verdict, setVerdict] = useState<Verdict>()
  const [reasoning, setReasoning] = useState('')
  const [reply, setReply] = useState(initialReply || '')
  const [evidence, setEvidence] = useState(source?.url || '')
  const [loading, setLoading] = useState(false)
  const [warning, setWarning] = useState('')
  const { busy, error, submit } = useSubmit(async () => {
    if (!verdict) throw new Error('判断結果を選択してください。')
    await send({ verdict, reasoning, reply, evidence })
  })
  async function generate() {
    setWarning('')
    setLoading(true)
    try {
      const result = await api<{ reply: string }>('draft', 'POST', {
        title: item.title,
        verdict,
        reasoning,
        reference: source?.url === evidence ? source.title : undefined,
      })
      setReply(result.reply)
      setWarning('AIの下書きです。条件や機密情報を確認してください。')
    } catch (e) {
      setWarning(errorText(e))
    } finally {
      setLoading(false)
    }
  }
  return (
    <Modal title="技術判断を記録" close={close} wide>
      <form onSubmit={submit}>
        <div className="form-stack">
          <div className="context">
            {ticketNo(item.id)} · {item.company}
            <strong>{item.title}</strong>
          </div>
          <fieldset disabled={loading}>
            <legend>判断結果</legend>
            <div className="choices">
              {(['approved', 'conditional', 'declined'] as const).map((v) => (
                <label key={v} className={v}>
                  <input
                    type="radio"
                    name="verdict"
                    required
                    checked={v === verdict}
                    onChange={() => setVerdict(v)}
                  />
                  {labels[v]}
                </label>
              ))}
            </div>
            <label>
              判断理由・条件（社内用）
              <textarea
                required
                rows={3}
                value={reasoning}
                maxLength={4000}
                onChange={(e) => setReasoning(e.target.value)}
                placeholder="技術的な根拠、必要な条件、制約を記録してください"
              />
            </label>
            <label>
              根拠のリンク（任意）
              <input
                type="url"
                value={evidence}
                maxLength={2048}
                placeholder="https://…"
                onChange={(e) => setEvidence(e.target.value)}
              />
            </label>
            <div className="field">
              <div className="between">
                <label htmlFor="customer">顧客向け回答</label>
                {ai && (
                  <button
                    type="button"
                    className="text-btn"
                    disabled={!verdict || !reasoning.trim() || !!reply}
                    onClick={generate}
                  >
                    <Sparkles />
                    {loading ? '作成中…' : 'AIで下書き'}
                  </button>
                )}
              </div>
              <textarea
                id="customer"
                required
                rows={4}
                placeholder="営業がそのままお客様に伝えられる文章を入力してください"
                value={reply}
                maxLength={4000}
                onChange={(e) => setReply(e.target.value)}
              />
              <span className="hint" role="status">
                {warning ||
                  (initialReply
                    ? '過去の回答を引用しています。今回の条件に合わせて編集してください。'
                    : 'コピー対象はこの回答だけです。自動送信はされません。')}
              </span>
              {ai && (
                <span className="hint">
                  AIは件名、判断結果、判断理由、選択した参考資料名をローカルのOllamaに送ります。
                </span>
              )}
            </div>
          </fieldset>
          <Alert message={error} />
        </div>
        <Footer busy={busy || loading} save="判断を確定" close={close}>
          <Check />
        </Footer>
      </form>
    </Modal>
  )
}
