import { useState } from 'react'
import type { RequestInput, Ticket } from '../shared/model'
import { extractNotes } from '../shared/intake'
import { localDay } from '../shared/dates'
import { Form } from './Form'
import { Suggestions } from './Related'

import { MeetingNotes } from './MeetingNotes'

const blank: RequestInput = {
  company: '',
  title: '',
  requester: '',
  assignee: '',
  due: '',
  amount: null,
  notes: '',
  tags: [],
  repository: '',
}

type Props = {
  item?: Ticket
  all?: Ticket[]
  send: (input: RequestInput) => Promise<void>
  close: () => void
}

export function RequestForm({ item, all, send, close }: Props) {
  const [data, setData] = useState<RequestInput>(item ?? blank)
  const [tags, setTags] = useState(data.tags.join(', '))

  function extract(notes: string) {
    const fields = extractNotes(notes, localDay())
    const updates = Object.entries(fields).filter(([key]) => {
      if (key === 'tags') return !tags.trim()
      const value = data[key as keyof RequestInput]
      return value === '' || value === null
    })
    if (!tags.trim() && fields.tags) setTags(fields.tags.join(', '))
    setData({ ...data, notes, ...Object.fromEntries(updates) })
    return updates.length ? 'Check the suggested values below.' : 'No empty fields could be filled.'
  }

  function input(
    key: 'title' | 'company' | 'requester' | 'assignee' | 'due' | 'repository',
    label: string,
    limit = 120,
  ) {
    return (
      <label>
        {label}
        <input
          type={key === 'due' ? 'date' : 'text'}
          value={data[key]}
          required={key !== 'repository'}
          maxLength={limit}
          onChange={(e) => setData({ ...data, [key]: e.target.value })}
        />
      </label>
    )
  }

  function save() {
    const { title, company, requester, assignee, due, amount, notes, repository } = data
    return send({
      title,
      company,
      requester,
      assignee,
      due,
      amount,
      notes,
      repository,
      tags: tags
        .split(/[,、，]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    })
  }

  return (
    <Form
      wide
      title={item ? 'Edit request' : 'New request'}
      submit={item ? 'Save changes' : 'Create request'}
      save={save}
      close={close}
    >
      <MeetingNotes
        notes={data.notes}
        showExample={!item}
        update={(notes) => setData({ ...data, notes })}
        fill={extract}
      />
      {input('title', 'Technical question')}
      {all && <Suggestions title={data.title} notes={data.notes} tags={tags} all={all} />}
      <div className="pair">
        {input('company', 'Customer')}
        {input('due', 'Due date')}
        {input('requester', 'Requested by', 60)}
        {input('assignee', 'Engineer', 60)}
        <label>
          Deal value (JPY, optional)
          <input
            type="number"
            min="0"
            max={Number.MAX_SAFE_INTEGER}
            step="1"
            value={data.amount ?? ''}
            onChange={(e) =>
              setData({ ...data, amount: e.target.value === '' ? null : Number(e.target.value) })
            }
          />
        </label>
        <label>
          Tags (optional)
          <input value={tags} placeholder="SSO, SAML" onChange={(e) => setTags(e.target.value)} />
        </label>
      </div>
      {input('repository', 'Public GitHub repository (optional, owner/repo)', 140)}
    </Form>
  )
}
