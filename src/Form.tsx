import { useState, type FormEvent, type ReactNode } from 'react'
import { Alert } from './common'
import { errorText } from './api'
import { Modal } from './Modal'

type Props = {
  title: string
  submit: string
  close: () => void
  save: () => Promise<void>
  children: ReactNode
  wide?: boolean
  disabled?: boolean
}

export function Form({ title, submit, close, save, children, wide, disabled }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function send(event: FormEvent) {
    event.preventDefault()
    if (busy || disabled) return
    setBusy(true)
    setError('')
    try {
      await save()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={title} close={close} wide={wide}>
      <form onSubmit={send}>
        <div className="fields">{children}</div>
        <footer className="dialog-footer">
          <Alert message={error} />
          <button type="button" className="secondary" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy || disabled}>
            {busy ? 'Saving…' : submit}
          </button>
        </footer>
      </form>
    </Modal>
  )
}
