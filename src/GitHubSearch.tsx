import { useState, type FormEvent } from 'react'
import { ArrowUpRight, GitPullRequest, CircleDot } from 'lucide-react'
import type { Ticket } from '../shared/model'
import type { GitHubHit } from '../server/github'
import { Alert } from './common'
import { api, errorText } from './api'

type Props = { item: Ticket; pick?: (hit: GitHubHit) => void }

export function GitHubSearch({ item, pick }: Props) {
  const [repo, setRepo] = useState(item.repository)
  const [query, setQuery] = useState(item.tags[0] || '')
  const [busy, setBusy] = useState(false)
  const [hits, setHits] = useState<GitHubHit[]>()
  const [error, setError] = useState('')

  async function search(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    setHits(undefined)
    try {
      setHits(await api<GitHubHit[]>('github', 'POST', { repository: repo, keyword: query }))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="github">
      <h3>Public issues and pull requests</h3>
      <form onSubmit={search}>
        <label>
          Repository
          <input
            required
            placeholder="owner/repo"
            maxLength={140}
            disabled={busy}
            value={repo}
            onChange={(e) => {
              setRepo(e.target.value)
              setHits(undefined)
            }}
          />
        </label>
        <label>
          Keyword
          <input
            required
            maxLength={64}
            disabled={busy}
            value={query}
            placeholder="SAML"
            onChange={(e) => {
              setQuery(e.target.value)
              setHits(undefined)
            }}
          />
        </label>
        <button className="secondary" disabled={busy}>
          {busy ? 'Searching…' : 'Search GitHub'}
        </button>
      </form>
      <small>
        Only the repository and keyword go to GitHub. Keep customer details out of your search.
      </small>
      <Alert message={error} />
      {hits?.length === 0 && <p>No matches. Try another keyword.</p>}
      {hits?.map((h) => (
        <div className="hit" key={h.url}>
          <small>
            {h.kind === 'issue' ? <CircleDot /> : <GitPullRequest />} ${h.number} · {h.state}
          </small>
          <a href={h.url} target="_blank" rel="noreferrer">
            {h.title}
            <ArrowUpRight />
          </a>
          {pick && (
            <button className="text" onClick={() => pick(h)}>
              Use as evidence
            </button>
          )}
        </div>
      ))}
    </section>
  )
}
