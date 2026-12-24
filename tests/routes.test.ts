import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { handleApi } from '../server/routes.ts'
import { Store } from '../server/store.ts'
import type { RequestInput } from '../shared/model.ts'
import { serve } from './http-server.ts'

const input: RequestInput = {
  title: 'Can we export reports to CSV?',
  company: 'Example Co.',
  requester: 'Jamie',
  assignee: 'Kris',
  due: '2028-03-30',
  amount: null,
  notes: 'The customer needs monthly reports.',
  tags: ['CSV'],
  repository: '',
}

async function startApi(t: TestContext) {
  const store = new Store(':memory:')
  t.after(() => store.close())
  const request = await serve(t, (req, res) => handleApi(req, res, store, ''))
  async function api(
    method: string,
    path: string,
    status: number,
    data?: unknown,
    mime = 'application/json; charset=utf-8',
  ) {
    const body = typeof data === 'string' ? data : JSON.stringify(data)
    const response = await request('/api' + path, {
      method,
      body,
      headers: body === undefined ? {} : { 'Content-Type': mime },
    })
    assert.equal(response.status, status, `${method} ${path}`)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const type = status >= 400 ? 'application/problem+json' : 'application/json'
    assert.equal(response.headers.get('content-type'), type + '; charset=utf-8')
    const result = await response.json()
    if (status === 201) assert.equal(response.headers.get('location'), '/api/tickets/' + result.id)
    if (status >= 400) {
      assert.equal(result.status, status)
      assert.match(result.title, /\S/)
      assert.match(result.detail, /\S/)
      assert.equal(result.error, result.detail)
    }
    return result
  }
  return { api, request, store }
}

test('a new resource has a location, preserves decisions and rejects stale updates', async (t) => {
  const { api } = await startApi(t)
  const ticket = await api('POST', '/tickets', 201, input)
  assert.equal(ticket.status, 'pending')
  const path = `/tickets/${ticket.id}`
  assert.deepEqual(await api('GET', path, 200), ticket)
  const review = await api('PATCH', path, 200, { type: 'review', version: ticket.version })
  assert.equal(review.status, 'reviewing')
  await api('PATCH', path, 409, { type: 'ask', comment: 'How often?', version: ticket.version })
  const decision = {
    verdict: 'approved',
    reasoning: 'Available on all plans.',
    reply: 'You can download monthly CSV reports.',
    evidence: '',
  }
  const done = await api('PATCH', path, 200, { type: 'decide', decision, version: review.version })
  assert.deepEqual(done.decision, decision)
  await api('GET', '/tickets/999', 404)
  await api('PATCH', '/tickets/999', 404, { type: 'review', version: 1 })
  await api('DELETE', '/samples', 200, {})
  await api('DELETE', '/samples', 200)
  assert.deepEqual(await api('GET', '/tickets', 200), { tickets: [done], ai: false })
})

test('method and path checks run before parsing a request body', async (t) => {
  const { api, request } = await startApi(t)
  await api('POST', '/missing', 404, '{')
  await api('DELETE', '/draft', 405)
  const response = await request('/api/tickets', { method: 'PUT' })
  assert.equal(response.status, 405)
  assert.equal(response.headers.get('allow'), 'GET, POST, HEAD')
  const head = await request('/api/tickets?refresh=1', { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal(await head.text(), '')
  assert.equal(
    Number(head.headers.get('content-length')),
    Buffer.byteLength(JSON.stringify({ tickets: [], ai: false })),
  )
})

test('JSON validation enforces the body limit in bytes', async (t) => {
  const { api } = await startApi(t)
  await api('POST', '/tickets', 415, input, 'text/plain')
  await api('POST', '/tickets', 400, '{')
  await api('POST', '/tickets', 400, [])
  const json = JSON.stringify({ ...input, notes: 'Budget in ¥' })
  const maxBody = json + ' '.repeat(96 * 1024 - Buffer.byteLength(json))
  await api('POST', '/tickets', 413, maxBody + ' ')
  await api('POST', '/tickets', 201, maxBody)
  assert.equal((await api('GET', '/tickets', 200)).tickets.length, 1)
})

test('disabled drafting never contacts a service', async (t) => {
  const { api } = await startApi(t)
  const outbound = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected outbound request')
  })
  const disabled = await api('POST', '/draft', 503, {
    title: input.title,
    verdict: 'approved',
    reasoning: 'Available on all plans.',
  })
  assert.match(disabled.error, /disabled/)
  assert.equal(outbound.mock.callCount(), 0)
})

test('unexpected failures do not expose exception messages', async (t) => {
  const { api, store } = await startApi(t)
  t.mock.method(store, 'list', () => {
    throw new Error('private details')
  })
  assert.doesNotMatch(JSON.stringify(await api('GET', '/tickets', 500)), /private details/)
})
