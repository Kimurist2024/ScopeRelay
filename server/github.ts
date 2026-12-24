import { HttpError } from './http.ts'

export interface GitHubHit {
  title: string
  url: string
  kind: 'issue' | 'pr' | 'file'
  state: string
  number?: number
}

export class GitHubError extends HttpError {}

const repoPattern = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/(?!\.{1,2}$)[a-z0-9._-]{1,100}$/i
const keywordPattern = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._+-]{0,63}$/u
const maxHits = 6

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseHit(item: unknown, repo: string): GitHubHit | null {
  if (!isObject(item)) return null
  const { title, number, state, html_url } = item
  if (
    typeof number !== 'number' ||
    !Number.isSafeInteger(number) ||
    number < 1 ||
    typeof title !== 'string' ||
    !title.trim() ||
    typeof html_url !== 'string' ||
    (state !== 'open' && state !== 'closed')
  )
    return null

  // Derive the link locally and reject results outside the requested repository.
  const pr = isObject(item.pull_request)
  const url = `https://github.com/${repo}/${pr ? 'pull' : 'issues'}/${number}`
  if (html_url.toLowerCase() !== url.toLowerCase()) return null
  return { title: title.trim(), url, kind: pr ? 'pr' : 'issue', state, number }
}

function parseResults(data: unknown, repo: string): GitHubHit[] {
  if (!isObject(data) || !Array.isArray(data.items)) {
    throw new GitHubError(502, 'GitHub returned unreadable search results.')
  }
  if (data.incomplete_results === true) {
    throw new GitHubError(504, 'GitHub returned partial results. Try a more specific search term.')
  }
  const hits = data.items
    .slice(0, maxHits)
    .map((item) => parseHit(item, repo))
    .filter((hit) => hit !== null)
  if (data.items.length > 0 && hits.length === 0) {
    throw new GitHubError(502, 'GitHub returned no verifiable results for this repository.')
  }
  return hits
}

/** One anonymous request for public issues and PRs. Never send the full ticket or credentials. */
export async function searchGitHub(
  repository: unknown,
  keyword: unknown,
  fetcher = fetch,
): Promise<GitHubHit[]> {
  const repo = typeof repository === 'string' ? repository.trim() : ''
  const term = typeof keyword === 'string' ? keyword.normalize('NFKC').trim() : ''
  if (!repoPattern.test(repo)) {
    throw new GitHubError(400, 'Enter a public repository in owner/repo format.')
  }
  if (!keywordPattern.test(term)) {
    throw new GitHubError(
      400,
      'Use up to 64 characters. Start with a letter or digit and limit punctuation to . _ + -',
    )
  }
  const url = new URL('https://api.github.com/search/issues')
  url.searchParams.set('q', `repo:${repo} in:title,body "${term}"`)
  url.searchParams.set('per_page', String(maxHits))

  const signal = AbortSignal.timeout(8000)
  try {
    const response = await fetcher(url, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'ScopeRelay' },
      redirect: 'error',
      signal,
    })
    if (response.status === 403 || response.status === 429) {
      throw new GitHubError(429, 'GitHub search has reached its rate limit. Try again later.')
    }
    if (response.status === 404 || response.status === 422) {
      throw new GitHubError(400, 'Check the repository name and search term.')
    }
    if (!response.ok) throw new GitHubError(502, 'GitHub search failed. Try again later.')
    const data: unknown = await response.json()
    return parseResults(data, repo)
  } catch (error) {
    if (error instanceof GitHubError) throw error
    if (signal.aborted || (error instanceof Error && error.name === 'TimeoutError')) {
      throw new GitHubError(504, 'GitHub search timed out. Try again.')
    }
    throw new GitHubError(502, 'Could not reach GitHub. Check your connection.')
  }
}
