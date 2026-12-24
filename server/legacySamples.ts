import { createHash } from 'node:crypto'
import type { Ticket } from '../shared/model.ts'
import { buildSample, examples } from './samples.ts'

// Signatures of the original v0.1 Japanese examples. Dates vary with launch time
// and are compared separately. A changed field or an extra event disqualifies a row.
const originals: Record<number, string> = {
  12: 'd6d37c6f9b8c1e3e9a1747de579bdf5960655d489941fc8b50b2e0d1f9a66b73',
  11: '52ecd3511603295aa40dcec4ad6d6eda78d41d8c8ddb1c1761d0246ca6b2930d',
  10: '08700bb992035866a057272828a43597f271babd9db852e6f3dc1fa61af19ddc',
  9: '303479346216a236205ed865c554e571dc3bacdcba1a13666273199b7d43bcea',
  8: '94803408d47f249675d73c61d1f6c1adf627559d6bfcb4a9303b17c7af1b243c',
  7: '3a449faefb7d06fc67902f4bb1d9ec07be4b853d34d579c429c57a6f0e63e918',
  6: '5d76a53a7d008175dc6c2de8df34600ce4c5a86e1e13581d1fbb7064d63cddb3',
  5: 'dac5655886a16d8d0fdf33f148c80264f766e0639e3209fd248ac827156e9e9a',
  4: '3e21480bc79651a37bfee6233c4ea6020917f8b69664b0966f21b497d32f62c0',
  3: 'd3da4d3d0982dcb858c81fe7460ffb5e923cf95cdd1d507a4ea488b7cfe4dcb2',
}

function signature({ id, ...ticket }: Ticket) {
  const timestamps = ['due', 'createdAt', 'updatedAt', 'at']
  const content = JSON.stringify({ id, ...ticket }, (key, value) =>
    timestamps.includes(key) ? undefined : value,
  )
  return createHash('sha256').update(content).digest('hex')
}

/** Translate untouched examples on read, without rewriting the user's database. */
export function translateSample(ticket: Ticket): Ticket {
  if (!ticket.sample || !originals[ticket.id] || signature(ticket) !== originals[ticket.id])
    return ticket
  const example = examples.find((item) => item.id === ticket.id)
  const created = Date.parse(ticket.createdAt)
  if (!example || !Number.isFinite(created)) return ticket

  const launch = new Date(created + example.ageHours * 3_600_000)
  const translated = buildSample(example, launch)
  if (ticket.due !== translated.due || ticket.updatedAt !== translated.updatedAt) return ticket
  if (ticket.history.some((event, index) => event.at !== translated.history[index]?.at)) return ticket
  return translated
}
