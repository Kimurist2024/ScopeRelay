import assert from 'node:assert/strict'
import test from 'node:test'
import { GitHubError, searchGitHub } from '../server/github.ts'

function issue(number: number) {
  return {
    number,
    title: 'CSV export',
    html_url: `https://github.com/Team/app/issues/${number}`,
    state: 'open',
  }
}
const pr = {
  ...issue(2),
  state: 'closed',
  html_url: 'https://github.com/Team/app/pull/2',
  pull_request: {},
}

test('uses one anonymous, scoped GitHub request and maps issues and PRs', async () => {
  let calls = 0
  const hits = await searchGitHub('team/app', 'ＣＳＶ export', async (url, init) => {
    calls++
    assert.ok(url instanceof URL)
    assert.equal(url.origin + url.pathname, 'https://api.github.com/search/issues')
    assert.equal(url.searchParams.get('q'), 'repo:team/app in:title,body "CSV export"')
    assert.equal(url.searchParams.get('per_page'), '6')
    assert.equal(new Headers(init?.headers).has('Authorization'), false)
    assert.equal(init?.redirect, 'error')
    assert.ok(init?.signal instanceof AbortSignal)
    return Response.json({ items: [issue(1), pr] })
  })
  assert.equal(calls, 1)
  assert.deepEqual(hits, [
    {
      title: 'CSV export',
      number: 1,
      state: 'open',
      kind: 'issue',
      url: 'https://github.com/team/app/issues/1',
    },
    {
      title: 'CSV export',
      number: 2,
      state: 'closed',
      kind: 'pr',
      url: 'https://github.com/team/app/pull/2',
    },
  ])
})

test('rejects repository or query injection before calling GitHub', async () => {
  let calls = 0
  const unused = async () => {
    calls++
    return Response.json({ items: [] })
  }
  for (const repo of [
    '../app',
    'team/..',
    'team/app/other',
    'a/b org:c',
    'https://github.com/team/app',
  ]) {
    await assert.rejects(searchGitHub(repo, 'SSO', unused), { status: 400 })
  }
  for (const term of ['', 'a'.repeat(65), 'a" OR repo:foo/bar', 'ＳＳＯ：', 'a\nb', 'is:open']) {
    await assert.rejects(searchGitHub('team/app', term, unused), { status: 400 })
  }
  assert.equal(calls, 0)
})

test('only returns validated same-repository links and at most six hits', async () => {
  const unsafe = ['javascript:alert(1)', 'https://github.com/other/app/issues/1', pr.html_url]
  const items = [...unsafe.map((html_url) => ({ ...issue(1), html_url })), null, pr]
  const search = (rows: unknown[]) =>
    searchGitHub('Team/app', 'C++', async () => Response.json({ items: rows }))
  assert.deepEqual(
    (await search(items)).map((hit) => hit.number),
    [2],
  )
  assert.equal((await search(Array.from({ length: 10 }, (_, i) => issue(i + 1)))).length, 6)
  assert.deepEqual(await search([]), [])
  await assert.rejects(search([null]), { status: 502 })
})

test('surfaces service, timeout, and malformed response errors without leaking upstream details', async () => {
  for (const [status, expected] of [
    [403, 429],
    [429, 429],
    [422, 400],
    [503, 502],
    [200, 502],
  ] as const) {
    await assert.rejects(
      searchGitHub('team/app', 'SSO', async () => new Response('private details', { status })),
      (e: unknown) =>
        e instanceof GitHubError && e.status === expected && !e.message.includes('private'),
    )
  }
  for (const [result, status] of [
    [{}, 502],
    [{ items: [], incomplete_results: true }, 504],
  ] as const) {
    await assert.rejects(
      searchGitHub('team/app', 'SSO', async () => Response.json(result)),
      { status },
    )
  }
  await assert.rejects(
    searchGitHub('team/app', 'SSO', async () => {
      throw new DOMException('timeout', 'TimeoutError')
    }),
    { status: 504 },
  )
})
