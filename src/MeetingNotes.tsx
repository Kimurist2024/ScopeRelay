import { useState } from 'react'

const example = `Customer: Maple Goods
Request: Export monthly sales reports as CSV
Store managers need to filter reports by location before downloading.
Deal value: JPY 6,000,000
Due: Tomorrow
Requested by: Alex Morgan
Engineer: Sam Rivera`

type Props = {
  notes: string
  showExample: boolean
  update: (notes: string) => void
  fill: (notes: string) => string
}

export function MeetingNotes({ notes, showExample, update, fill }: Props) {
  const [notice, setNotice] = useState('')
  const extract = (value: string) => setNotice(fill(value))
  return (
    <div className="note-entry">
      <div className="between">
        <label htmlFor="notes">Meeting notes</label>
        {!notes && showExample && (
          <button type="button" className="text" onClick={() => extract(example)}>
            Try an example
          </button>
        )}
      </div>
      <textarea
        id="notes"
        required
        rows={4}
        maxLength={10000}
        placeholder={'Customer: Maple Goods\nRequest: Can we export monthly reports?\nDue: Tomorrow'}
        value={notes}
        onChange={(e) => {
          update(e.target.value)
          setNotice('')
        }}
      />
      <div className="between">
        <small role="status">{notice || 'Only empty fields will be filled.'}</small>
        <button type="button" className="text" disabled={!notes.trim()} onClick={() => extract(notes)}>
          Fill from notes
        </button>
      </div>
    </div>
  )
}
