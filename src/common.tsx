import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Check, Copy, X } from 'lucide-react'
import type { Status, Ticket } from '../shared/model'
import { localDay, shortDate } from '../shared/dates'

export const labels: Record<Status, string> = {
  pending: '未着手',
  reviewing: '検討中',
  needs_info: '確認待ち',
  approved: '対応可',
  conditional: '条件付き',
  declined: '対応不可',
}
export const ticketNo = (id: number) => 'SR-' + String(id).padStart(3, '0')
export const yen = (amount: number | null) =>
  amount === null ? '未設定' : '¥' + amount.toLocaleString('ja-JP')
export const errorText = (e: unknown) => (e instanceof Error ? e.message : '操作に失敗しました。')
export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  let response
  try {
    response = await fetch('/api/' + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  } catch {
    throw new Error('サーバーに接続できません。起動状態を確認してください。')
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || '操作に失敗しました。')
  return result
}
export function Badge({ status }: { status: Status }) {
  return (
    <span className={'badge ' + status}>
      <i />
      {labels[status]}
    </span>
  )
}
export function Due({ item, full = false }: { item: Ticket; full?: boolean }) {
  const { due } = item
  const today = localDay()
  const urgency = item.decision
    ? ''
    : due < today
      ? '期限超過'
      : due === today
        ? '今日'
        : due === localDay(1)
          ? '明日'
          : ''
  const date = (due.slice(0, 4) === today.slice(0, 4) ? '' : due.slice(0, 4) + '年') + shortDate(due)
  return (
    <span className={urgency && urgency !== '明日' ? 'urgent' : ''} title={date}>
      {urgency ? (full ? date + '（' + urgency + '）' : urgency) : date}
    </span>
  )
}
export function Avatar({ name }: { name: string }) {
  const tone = ['jade', 'indigo', 'gold', 'berry', 'sky'][name.charCodeAt(0) % 5]
  return (
    <span className={'avatar ' + tone} aria-hidden="true">
      {Array.from(name)[0]}
    </span>
  )
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="modal-top">
        <h2>{title}</h2>
        <button type="button" aria-label="閉じる" onClick={close} className="icon">
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function CopyButton({
  value,
  link = false,
  label = '回答をコピー',
}: {
  value: string
  link?: boolean
  label?: string
}) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (copied) {
      const id = setTimeout(() => setCopied(false), 2000)
      return () => clearTimeout(id)
    }
  }, [copied])
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      window.prompt('選択してコピーしてください', value)
    }
  }
  return (
    <button type="button" className={link ? 'subtle' : 'primary'} onClick={copy}>
      {copied ? <Check /> : <Copy />}
      {copied ? 'コピー済み' : link ? 'リンクをコピー' : label}
    </button>
  )
}
export function Alert({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="error">
      {message}
    </p>
  ) : null
}

export function BrandSymbol({ id }: { id: number }) {
  const shapes = [
    <path key="a" d="M3 19 12 3l3.2 5.6-6 10.4zM11.6 19l5-8.6 5 8.6z" />,
    <path key="b" d="M3 8l5-3v14l-5 3zM10 5l5-3v14l-5 3zM17 9l5-3v11l-5 3z" />,
    <path
      key="c"
      d="M12 10C0 11 8-4 12 5c4-9 12 6 0 5m2 2c-1-12 14-4 5 0 9 4-6 12-5 0m-2 2c12-1 4 14 0 5-4 9-12-6 0-5m-2-2c1 12-14 4-5 0-9-4 6-12 5 0"
    />,
    <path key="d" d="M1 12 12 1l11 11-11 11zm6 0 5 5 5-5-5-5z" fillRule="evenodd" />,
  ]
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={['#07877d', '#5278dc', '#a85ac0', '#d28b37'][id % 4]}
    >
      {shapes[id % 4]}
    </svg>
  )
}
