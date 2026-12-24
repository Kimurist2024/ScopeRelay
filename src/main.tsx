import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AlarmClock,
  ArrowDownWideNarrow,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  CircleCheckBig,
  CircleHelp,
  ClipboardList,
  FlaskConical,
  Inbox,
  Layers3,
  LayoutDashboard,
  ListFilter,
  Plus,
  RefreshCw,
  Search,
  Timer,
  X,
} from 'lucide-react'
import type { Ticket, Status } from '../shared/model'
import { localDay, shortDate } from '../shared/dates'
import { Alert, Badge, BrandSymbol, Due, Modal, api, errorText, labels, ticketNo, yen } from './common'
import { RequestForm } from './forms'
import { Detail } from './Detail'
import './style.css'

type Filter = 'open' | 'soon' | Status | 'done'
const isSoon = (t: Ticket) => !t.decision && t.due <= localDay(1)
const isLibrary = (filter: Filter) => ['done', 'approved', 'conditional', 'declined'].includes(filter)
const byDue = (a: Ticket, b: Ticket) => a.due.localeCompare(b.due) || b.id - a.id
const byAmount = (a: Ticket, b: Ticket) => (b.amount ?? -1) - (a.amount ?? -1)
const normalize = (s: string) => s.normalize('NFKC').toLowerCase()
const numberFromHash = () => Number(/^#ticket\/(\d+)$/.exec(location.hash)?.[1]) || null

function Overview({
  items,
  filter,
  choose,
}: {
  items: Ticket[]
  filter: Filter
  choose: (v: Filter) => void
}) {
  const done = items.filter((i) => i.decision)
  const average =
    done.reduce((ms, t) => ms + Date.parse(t.updatedAt) - Date.parse(t.createdAt), 0) /
    (done.length || 1) /
    3600000
  const cards = [
    {
      label: '判断待ち',
      amount: items.length - done.length,
      icon: ClipboardList,
      tone: 'blue',
      key: 'open',
      help: '未着手・検討中・確認待ちを表示',
    },
    {
      label: '期限間近',
      amount: items.filter(isSoon).length,
      icon: AlarmClock,
      tone: 'orange',
      key: 'soon',
      help: '期限超過と今日・明日期限の依頼を表示',
    },
    {
      label: '判断済み',
      amount: done.length,
      icon: CircleCheckBig,
      tone: 'teal',
      key: 'done',
      help: '回答ライブラリを開く',
    },
  ] as const
  return (
    <div className="stats">
      {cards.map(({ label, amount, icon: Icon, tone, key, help }) => (
        <button
          key={key}
          className={'stat panel ' + tone}
          onClick={() => choose(key)}
          title={help}
          aria-pressed={filter === key}
        >
          <span className="stat-mark">
            <Icon />
          </span>
          <span className="stat-body">
            {label}
            <strong>
              {amount}
              <small>件</small>
            </strong>
          </span>
        </button>
      ))}
      <div
        className="stat panel violet"
        title="判断済みの全案件で、依頼の作成から直近の判断までにかかった時間の平均"
      >
        <span className="stat-mark">
          <Timer />
        </span>
        <span className="stat-body">
          平均判断時間
          <strong>
            {done.length ? (average > 0 && average < 0.1 ? '<0.1' : average.toFixed(1)) : '—'}
            <small>時間</small>
          </strong>
        </span>
      </div>
    </div>
  )
}

function Guide({ close }: { close: () => void }) {
  return (
    <Modal title="ScopeRelay の使い方" close={close}>
      <div className="form-stack guide">
        <h3>1　営業が依頼する</h3>
        <p>
          「新しい依頼」に商談メモを貼り、メモから補完します。「顧客：」「要望：」「回答期限：」などを1行ずつ記載すると、項目を抽出できます。担当者と期限を確認して保存します。
        </p>
        <h3>2　技術担当が判断する</h3>
        <p>
          類似の判断や GitHub の公開 Issue・PR
          を参考に、対応可・条件付き・対応不可から選びます。情報が不足しているときは「依頼者に確認」で質問を残せます。
        </p>
        <h3>3　営業が顧客に回答する</h3>
        <p>
          回答ライブラリで判断済みの依頼を開き、「回答をコピー」で顧客向けの文章だけをコピーします。条件が変わったら再検討を依頼できます。
        </p>
        <p className="context">
          この端末のローカル環境で動作します。担当者名は記録用です。ログインによる制限や外部への通知はありません。サンプルは架空のデータです。
        </p>
        <p className="hint">
          平均判断時間は依頼から直近の確定までの経過時間です。期限間近には明日までの依頼と期限超過を含みます。
        </p>
      </div>
    </Modal>
  )
}

function App() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [ai, setAi] = useState(false)
  const [selected, setSelected] = useState<number | null>(numberFromHash)
  const [filter, setFilter] = useState<Filter>(location.hash === '#library' ? 'done' : 'open')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('default')
  const [overlay, setOverlay] = useState<'create' | 'help' | 'samples'>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [hidden, setHidden] = useState(localStorage.getItem('hideDemo') === 'yes')
  const [deleting, setDeleting] = useState(false)

  const close = () => {
    setOverlay(undefined)
    setDeleting(false)
  }
  function toggleDemo(hide: boolean) {
    localStorage.setItem('hideDemo', hide ? 'yes' : 'no')
    setHidden(hide)
  }
  function choose(next: Filter, id: number | null = null) {
    setFilter(next)
    setSelected(id)
    setQuery('')
    setSort('default')
    setError('')
    const hash = id ? '#ticket/' + id : isLibrary(next) ? '#library' : '#board'
    if (location.hash !== hash) history.pushState(null, '', hash)
    window.scrollTo(0, 0)
  }
  function followLink(data: Ticket[]) {
    const id = numberFromHash()
    const found = data.find((t) => t.id === id)
    if (found?.sample) toggleDemo(false)
    choose(found?.decision || location.hash === '#library' ? 'done' : 'open', found?.id ?? null)
    if (id && !found) setNotice('リンク先の依頼が見つかりません。')
  }
  async function refresh(initial = false) {
    try {
      const data = await api<{ tickets: Ticket[]; ai: boolean }>('tickets')
      setError('')
      setTickets(data.tickets)
      setAi(data.ai)
      if (initial) followLink(data.tickets)
      else setNotice('最新の状態に更新しました')
    } catch (e) {
      setError(errorText(e))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void refresh(true)
  }, [])
  useEffect(() => {
    function sync() {
      followLink(tickets)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [tickets])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 3100)
    return () => clearTimeout(id)
  }, [notice])
  function saved(ticket: Ticket) {
    setTickets((current) => [ticket, ...current.filter((t) => t.id !== ticket.id)])
    choose(ticket.decision ? 'done' : 'open', ticket.id)
    setNotice(
      ticket.decision
        ? '判断を確定し、回答ライブラリに保存しました'
        : ticket.version === 1
          ? '新しい依頼を作成しました'
          : '依頼を更新しました',
    )
    close()
  }
  const items = tickets.filter((t) => !hidden || !t.sample)
  const library = isLibrary(filter)
  const words = normalize(query.trim()).split(/\s+/)
  const list = items.filter((t) => {
    if (
      !(filter === 'open'
        ? !t.decision
        : filter === 'soon'
          ? isSoon(t)
          : filter === 'done'
            ? t.decision
            : t.status === filter)
    )
      return false
    if (!query.trim()) return true
    const text = normalize(
      [
        t.title,
        t.company,
        t.notes,
        t.requester,
        t.assignee,
        ticketNo(t.id),
        ...t.tags,
        t.decision?.reply,
        t.decision?.reasoning,
        ...t.history.filter((h) => h.kind === 'answer').map((h) => h.comment),
      ].join(' '),
    )
    return words.every((w) => text.includes(w))
  })
  if (sort === 'amount') list.sort(byAmount)
  if (sort === 'default' && !library) list.sort(byDue)
  if (sort === 'date') list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const current = list.find((t) => t.id === selected) ?? list[0]
  const choices: Filter[] = library
    ? ['done', 'approved', 'conditional', 'declined']
    : ['open', 'soon', 'pending', 'reviewing', 'needs_info']
  const category = { ...labels, open: '判断待ち', soon: '期限間近', done: '判断済み' }
  const noMatch = !!query || filter === 'soon' || (filter !== 'open' && filter !== 'done')
  const demoCount = tickets.filter((t) => t.sample).length
  async function removeSamples() {
    try {
      await api('samples', 'DELETE', {})
      setTickets((prev) => prev.filter((t) => !t.sample))
      choose('open')
      close()
      setNotice('サンプルを削除しました')
    } catch (e) {
      setError(errorText(e))
      close()
    }
  }
  return (
    <>
      <header className="top">
        <div className="frame">
          <button className="brand" onClick={() => choose('open')}>
            <img alt="" src="/mark.svg" />
            ScopeRelay
          </button>
          <nav aria-label="メイン">
            <button aria-pressed={!library} onClick={() => choose('open')}>
              <LayoutDashboard />
              判断ボード
            </button>
            <button aria-pressed={library} onClick={() => choose('done')}>
              <BookOpen />
              回答ライブラリ
            </button>
          </nav>
          <div className="utilities">
            <button className="subtle" aria-label="使い方" onClick={() => setOverlay('help')}>
              <CircleHelp />
              <span>使い方</span>
            </button>
            {demoCount > 0 && (
              <button className="demo-trigger" onClick={() => setOverlay('samples')}>
                <FlaskConical />
                {hidden ? 'サンプル非表示' : 'サンプル表示中'}
                <ChevronDown />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="frame">
        <div className="page-title between">
          <h1>{library ? '回答ライブラリ' : '判断ボード'}</h1>
          <button className="primary new-request" onClick={() => setOverlay('create')}>
            <Plus />
            新しい依頼
          </button>
        </div>
        {!loading && <Overview items={items} filter={filter} choose={(v) => choose(v)} />}
        <Alert message={error} />
        {loading ? (
          <p className="panel blank">読み込んでいます…</p>
        ) : (
          <div className={'split ' + (selected && current?.id === selected ? 'detail-on' : '')}>
            <section className="panel requests">
              <div className="list-controls">
                <div className="search-line">
                  <label className="search">
                    <Search />
                    <input
                      type="search"
                      aria-label="検索"
                      value={query}
                      placeholder={library ? '回答・顧客名で検索' : '依頼・顧客名で検索'}
                      onChange={(e) => {
                        setSelected(null)
                        history.replaceState(null, '', library ? '#library' : '#board')
                        setQuery(e.target.value)
                      }}
                    />
                  </label>
                  <button
                    className="outline icon"
                    aria-label="最新の状態に更新"
                    title="最新の状態に更新"
                    onClick={() => refresh()}
                  >
                    <RefreshCw />
                  </button>
                </div>
                <div className="between">
                  <label className="select-label">
                    <ListFilter />
                    {category[filter]}
                    <span className="count">{list.length}</span>
                    <ChevronDown />
                    <select
                      aria-label="ステータスで絞り込み"
                      value={filter}
                      onChange={(e) => choose(e.target.value as Filter)}
                    >
                      {choices.map((v) => (
                        <option key={v} value={v}>
                          {category[v]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="select-label sort">
                    <ArrowDownWideNarrow />
                    {sort === 'amount'
                      ? '金額順'
                      : sort === 'date'
                        ? '作成日順'
                        : library
                          ? '判断日順'
                          : '期限順'}
                    <select aria-label="並び順" value={sort} onChange={(e) => setSort(e.target.value)}>
                      <option value="default">{library ? '判断日順' : '期限順'}</option>
                      <option value="amount">金額順</option>
                      <option value="date">作成日順</option>
                    </select>
                  </label>
                </div>
              </div>
              <div className="list">
                {list.map((t) => (
                  <button
                    key={t.id}
                    className="list-item"
                    aria-current={t === current}
                    onClick={() => {
                      setSelected(t.id)
                      if (numberFromHash() !== t.id) history.pushState(null, '', '#ticket/' + t.id)
                      if (matchMedia('(max-width: 800px)').matches) window.scrollTo(0, 0)
                    }}
                  >
                    <div className="between">
                      <span className="company">
                        {t.sample ? <BrandSymbol id={(12 - t.id) % 4} /> : <BuildingMarker />}
                        <span>{t.company}</span>
                      </span>
                      <Badge status={t.status} />
                    </div>
                    <strong>{t.title}</strong>
                    <div className="item-meta">
                      <CalendarDays />
                      {library ? shortDate(t.updatedAt) + ' 判断' : <Due item={t} />}
                      <i />
                      {yen(t.amount)}
                      <span className="owner">{t.assignee}</span>
                    </div>
                  </button>
                ))}
              </div>
              {!list.length && (
                <div className="no-hits">
                  {noMatch ? '条件に一致する依頼はありません。' : 'まだ依頼がありません。'}
                  {noMatch && (
                    <button className="text-btn" onClick={() => choose(library ? 'done' : 'open')}>
                      絞り込みを解除
                    </button>
                  )}
                </div>
              )}
            </section>
            {current ? (
              <Detail
                key={current.id}
                item={current}
                all={items}
                ai={ai}
                onSaved={saved}
                onBack={() => {
                  setSelected(null)
                  history.pushState(null, '', library ? '#library' : '#board')
                }}
              />
            ) : (
              <div className="panel blank">
                <Inbox />
                <h2>
                  {noMatch
                    ? '一致する依頼がありません'
                    : library
                      ? '判断済みの回答はまだありません'
                      : '判断待ちの依頼はありません'}
                </h2>
                <p>
                  {noMatch
                    ? '検索語や絞り込み条件を変更してください。'
                    : library
                      ? '技術判断を確定すると、回答がここに保存されます。'
                      : '商談メモをもとに、技術担当への依頼を作成できます。'}
                </p>
                {!noMatch && (
                  <button
                    className="primary"
                    onClick={() => (library ? choose('open') : setOverlay('create'))}
                  >
                    {library ? '判断ボードを開く' : '新しい依頼を作成'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </main>
      {overlay === 'help' && <Guide close={close} />}
      {overlay === 'create' && (
        <RequestForm
          all={items}
          close={close}
          send={async (input) => saved(await api<Ticket>('tickets', 'POST', input))}
        />
      )}
      {overlay === 'samples' && (
        <Modal title="サンプル案件" close={close}>
          <div className="form-stack">
            <p>
              動作を試すための架空の依頼が{demoCount}
              件あります。サンプルを編集してもサンプルのままです。実際の案件は「新しい依頼」から追加してください。
            </p>
            {deleting ? (
              <>
                <p className="error">
                  編集したサンプルを含め、このデータベースのサンプルがすべて削除されます。この操作は取り消せません。
                </p>
                <button className="danger" onClick={removeSamples}>
                  サンプル{demoCount}件を削除する
                </button>
                <button className="outline" onClick={() => setDeleting(false)}>
                  戻る
                </button>
              </>
            ) : (
              <>
                <button
                  className="outline"
                  onClick={() => {
                    toggleDemo(!hidden)
                    choose('open')
                    close()
                  }}
                >
                  このブラウザでサンプルを{hidden ? '表示' : '非表示に'}する
                </button>
                <button className="text-btn red" onClick={() => setDeleting(true)}>
                  サンプルを削除…
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check />
          {notice}
          <button aria-label="通知を閉じる" onClick={() => setNotice('')}>
            <X />
          </button>
        </div>
      )}
    </>
  )
}
function BuildingMarker() {
  return <Layers3 />
}
createRoot(document.getElementById('root')!).render(<App />)
