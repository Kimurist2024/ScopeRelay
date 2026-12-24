import type { Decision, RequestInput } from '../shared/model.ts'

export class StoreError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function invalid(message: string): never {
  throw new StoreError(400, message)
}

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid('Provide a JSON object.')
  }
  return value as Record<string, unknown>
}

export function text(value: unknown, label: string, limit: number, optional = false): string {
  if (optional && value === undefined) return ''
  if (typeof value !== 'string' || (!optional && !value.trim())) {
    invalid(`${label} is required.`)
  }
  const trimmed = value.trim()
  if (trimmed.length > limit) invalid(`${label} must be at most ${limit} characters.`)
  return trimmed
}

function deadline(value: unknown) {
  const due = text(value, 'Due date', 10)
  if (
    !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(due) ||
    !Number.isFinite(Date.parse(due)) ||
    new Date(due).toISOString().slice(0, 10) !== due
  )
    invalid('Enter a valid due date in YYYY-MM-DD format.')
  return due
}

function dealValue(amount: unknown) {
  if (amount === null) return null
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) {
    invalid('Enter a whole number of yen, zero or greater.')
  }
  return amount
}

function tagList(tags: unknown) {
  if (!Array.isArray(tags) || tags.length > 8) invalid('Provide a list of up to 8 tags.')
  return [...new Set(tags.map((tag) => text(tag, 'Tag', 30)))]
}

function repositoryName(value: unknown) {
  const repository = text(value, 'Repository', 140, true)
  if (
    repository &&
    !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/(?!\.{1,2}$)[\w.-]{1,100}$/i.test(repository)
  ) {
    invalid('Enter a GitHub repository in owner/repo format.')
  }
  return repository
}

export function requestInput(input: unknown): RequestInput {
  const data = record(input)
  return {
    title: text(data.title, 'Title', 120),
    company: text(data.company, 'Company', 120),
    requester: text(data.requester, 'Requester', 60),
    assignee: text(data.assignee, 'Assignee', 60),
    due: deadline(data.due),
    amount: dealValue(data.amount),
    notes: text(data.notes, 'Meeting notes', 10000),
    tags: tagList(data.tags),
    repository: repositoryName(data.repository),
  }
}

export function decisionInput(input: unknown): Decision {
  const data = record(input)
  const { verdict } = data
  if (verdict !== 'approved' && verdict !== 'conditional' && verdict !== 'declined') {
    invalid('Select a decision.')
  }
  const evidence = text(data.evidence, 'Evidence URL', 2048, true)
  if (evidence && (!/^https?:\/\//i.test(evidence) || !URL.canParse(evidence))) {
    invalid('Enter an HTTP or HTTPS link for the evidence.')
  }
  return {
    verdict,
    reasoning: text(data.reasoning, 'Internal rationale', 4000),
    reply: text(data.reply, 'Customer reply', 4000),
    evidence,
  }
}
