import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test, type TestContext } from 'node:test'
import { handleApi } from '../server/routes.ts'
import { Store } from '../server/store.ts'
import type { RequestInput } from '../shared/model.ts'

const input: RequestInput = {
  title: 'CSV出力は可能ですか？',
  company: 'サンプル社',
  requester: '田中',
  assignee: '山田',
  due: '2028-03-30',
  amount: null,
  notes: '月次の集計に使います。',
  tags: ['CSV'],
  repository: '',
}

async function startApi(t: TestContext) {
  const store = new Store(':memory:')
  const server = createServer((req, res) => handleApi(req, res, store, ''))
  t.after(async () => {
    await server[Symbol.asyncDispose]()
    store.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const base = `http://127.0.0.1:${address.port}/api`
  const request = globalThis.fetch
  return async (
    method: string,
    path: string,
    status: number,
    data?: unknown,
    mime = 'application/json; charset=utf-8',
  ) => {
    const body = typeof data === 'string' ? data : JSON.stringify(data)
    const response = await request(base + path, {
      method,
      body,
      headers: body === undefined ? {} : { 'Content-Type': mime },
    })
    assert.equal(response.status, status, `${method} ${path}`)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.match(response.headers.get('content-type') ?? '', /^application\/json/)
    const result = await response.json()
    if (status >= 400) assert.match(result.error, /\S/)
    return result
  }
}

test('the HTTP API records a decision and rejects stale updates', async (t) => {
  const api = await startApi(t)
  const ticket = await api('POST', '/tickets', 201, input)
  assert.equal(ticket.status, 'pending')
  const path = `/tickets/${ticket.id}`
  const review = await api('PATCH', path, 200, { type: 'review', version: ticket.version })
  assert.equal(review.status, 'reviewing')
  await api('PATCH', path, 409, { type: 'ask', comment: '件数は？', version: ticket.version })
  const decision = {
    verdict: 'approved',
    reasoning: '標準機能',
    reply: 'CSV出力が可能です。',
    evidence: '',
  }
  const done = await api('PATCH', path, 200, { type: 'decide', decision, version: review.version })
  assert.deepEqual(done.decision, decision)
  await api('PATCH', '/tickets/999', 404, { type: 'review', version: 1 })
  await api('DELETE', '/samples', 200, {})
  assert.deepEqual(await api('GET', '/tickets', 200), { tickets: [done], ai: false })
})

test('JSON validation enforces the body limit in bytes', async (t) => {
  const api = await startApi(t)
  await api('POST', '/tickets', 415, input, 'text/plain')
  await api('POST', '/tickets', 400, '{')
  await api('POST', '/tickets', 400, [])
  const json = JSON.stringify(input)
  const maxBody = json + ' '.repeat(96 * 1024 - Buffer.byteLength(json))
  await api('POST', '/tickets', 413, maxBody + ' ')
  await api('POST', '/tickets', 201, maxBody)
  assert.equal((await api('GET', '/tickets', 200)).tickets.length, 1)
})

test('disabled AI returns a clear error without contacting a service', async (t) => {
  const api = await startApi(t)
  const outbound = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected outbound request')
  })
  const disabled = await api('POST', '/draft', 503, {
    title: input.title,
    verdict: 'approved',
    reasoning: '標準機能',
  })
  assert.match(disabled.error, /無効/)
  assert.equal(outbound.mock.callCount(), 0)
})
