import { useState } from 'react'
import type { Verdict } from '../shared/model'
import { api, errorText } from './api'

export function useReply(initialReply?: string) {
  const [reply, setReply] = useState(initialReply || '')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState(initialReply ? 'Adapt the previous reply to this customer.' : '')

  async function generate(
    title: string,
    verdict: Verdict | undefined,
    reasoning: string,
    reference?: string,
  ) {
    setNotice('')
    setLoading(true)
    try {
      const result = await api<{ reply: string }>('draft', 'POST', {
        title,
        verdict,
        reasoning,
        reference,
      })
      setReply(result.reply)
      setNotice('Review the draft for accuracy and confidential information.')
    } catch (e) {
      setNotice(errorText(e))
    } finally {
      setLoading(false)
    }
  }

  return { reply, setReply, notice, loading, generate }
}
