import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, Link2, X } from 'lucide-react'

type ModalProps = { title: string; close: () => void; wide?: boolean; children: ReactNode }

export function Modal({ title, close, wide, children }: ModalProps) {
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
      <header className="dialog-header">
        <h2>{title}</h2>
        <button type="button" className="icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  )
}

type CopyProps = { value: string; label?: string; link?: boolean }

export function CopyButton({ value, label = 'Copy reply', link = false }: CopyProps) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(id)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      window.prompt('Select and copy this text', value)
    }
  }

  const Icon = link ? Link2 : Copy
  const title = link ? 'Copy local link' : label
  return (
    <button
      type="button"
      title={title}
      aria-label={copied ? 'Copied' : title}
      className={link ? 'icon' : 'primary'}
      onClick={copy}
    >
      {copied ? <Check /> : <Icon />}
      {!link && (copied ? 'Copied' : label)}
    </button>
  )
}
