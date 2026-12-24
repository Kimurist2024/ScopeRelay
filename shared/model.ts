export type Verdict = 'approved' | 'conditional' | 'declined'
export type Status = 'pending' | 'reviewing' | 'needs_info' | Verdict

export interface RequestInput {
  title: string
  company: string
  requester: string
  assignee: string
  due: string // YYYY-MM-DD
  amount: number | null // JPY
  notes: string
  tags: string[]
  repository: string // owner/repo or empty
}

export interface Decision {
  verdict: Verdict
  reasoning: string
  reply: string
  evidence: string // one optional URL
}

export interface HistoryEntry {
  kind?: 'ask' | 'answer' | 'reopen'
  reopenReason?: string // Share separately from the prior decision in comment.
  at: string // ISO timestamp
  actor: string
  action: string // Event shown in the timeline
  comment: string
}

export interface Ticket extends RequestInput {
  id: number
  status: Status
  decision: Decision | null
  createdAt: string
  updatedAt: string
  history: HistoryEntry[] // oldest first
  sample: boolean
  version: number
}

export type Change = { version: number } & Update
export type Update =
  | { type: 'review' }
  | { type: 'ask'; comment: string }
  | { type: 'answer'; comment: string }
  | { type: 'decide'; decision: Decision }
  | { type: 'reopen'; comment: string }
  | { type: 'edit'; input: RequestInput }
