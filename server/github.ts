export interface GitHubHit {
  title: string
  url: string
  kind: 'issue' | 'pr' | 'file'
  state: string
  number?: number
}

export class GitHubError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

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

/** One anonymous request for public issues and PRs. Never send the full ticket or credentials. */
export async function searchGitHub(
  repository: string,
  keyword: string,
  fetcher = fetch,
): Promise<GitHubHit[]> {
  const repo = typeof repository === 'string' ? repository.trim() : ''
  const term = typeof keyword === 'string' ? keyword.normalize('NFKC').trim() : ''
  if (!repoPattern.test(repo)) {
    throw new GitHubError(400, '公開リポジトリを owner/repo の形式で入力してください。')
  }
  if (!keywordPattern.test(term)) {
    throw new GitHubError(
      400,
      '検索語は文字か数字で始め、空白と . _ + - を含む64文字以内で入力してください。',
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
      throw new GitHubError(429, 'GitHub の検索制限に達しました。しばらく待ってから再試行してください。')
    }
    if (response.status === 404 || response.status === 422) {
      throw new GitHubError(400, '公開リポジトリの名前と検索語を確認してください。')
    }
    if (!response.ok) throw new GitHubError(502, 'GitHub の検索でエラーが発生しました。')
    const data: unknown = await response.json()
    if (!isObject(data) || !Array.isArray(data.items)) {
      throw new GitHubError(502, 'GitHub の検索結果を読み取れませんでした。')
    }
    if (data.incomplete_results === true) {
      throw new GitHubError(504, 'GitHub の検索が完了しませんでした。検索語を絞って再試行してください。')
    }
    const hits = data.items
      .slice(0, maxHits)
      .map((item) => parseHit(item, repo))
      .filter((hit) => hit !== null)
    if (data.items.length > 0 && hits.length === 0) {
      throw new GitHubError(502, '指定したリポジトリの検索結果を確認できませんでした。')
    }
    return hits
  } catch (error) {
    if (error instanceof GitHubError) throw error
    if (signal.aborted || (error instanceof Error && error.name === 'TimeoutError')) {
      throw new GitHubError(504, 'GitHub の検索がタイムアウトしました。再試行してください。')
    }
    throw new GitHubError(502, 'GitHub から検索結果を取得できませんでした。')
  }
}
