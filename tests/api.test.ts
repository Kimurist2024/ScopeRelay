import { sampleTickets } from '../server/samples.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { api, ApiError, errorText } from '../src/api.ts'

test('the client sends JSON only with a body and supports no-content responses', async (t) => {
  const ticket = sampleTickets()[0]
  t.mock.method(globalThis, 'fetch', async (path: string, init: RequestInit) => {
    const headers = new Headers(init.headers)
    assert.equal(init.redirect, 'error')
    assert.ok(init.signal instanceof AbortSignal)
    assert.match(headers.get('accept') ?? '', /application\/problem\+json/)
    if (path === '/api/tickets') {
      assert.equal(init.method, 'POST')
      assert.equal(headers.get('content-type'), 'application/json')
      assert.equal(init.body, '{"title":"Report"}')
      return Response.json(ticket, { status: 201 })
    }
    assert.equal(path, '/api/samples')
    assert.equal(init.method, 'DELETE')
    assert.equal(headers.has('content-type'), false)
    assert.equal(init.body, undefined)
    return new Response(null, { status: 204 })
  })
  assert.deepEqual(await api('tickets', 'POST', { title: 'Report' }), ticket)
  assert.equal(await api('samples', 'DELETE'), undefined)
})

test('the client preserves problem details and HTTP status, including stale writes', async (t) => {
  const responses = [
    Response.json(
      { detail: 'Please refresh.' },
      {
        status: 409,
        headers: { 'content-type': 'application/problem+json; charset=utf-8' },
      },
    ),
    Response.json({ error: 'Invalid tag.' }, { status: 400 }),
    new Response('<html>unexpected</html>', { status: 502 }),
  ]
  t.mock.method(globalThis, 'fetch', async () => responses.shift())
  await assert.rejects(api('tickets/1', 'PATCH', {}), { status: 409, message: 'Please refresh.' })
  await assert.rejects(api('tickets'), { status: 400, message: 'Invalid tag.' })
  await assert.rejects(api('tickets'), { status: 502, message: 'Request failed (HTTP 502).' })
})

test('malformed or empty successful JSON gives an actionable client error', async (t) => {
  const replies = ['{', '', 'null', '42']
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(replies.shift(), { headers: { 'content-type': 'application/json' } }),
  )
  while (replies.length) {
    await assert.rejects(
      api('tickets'),
      (error) => error instanceof ApiError && /invalid response/.test(errorText(error)),
    )
  }
})

test('the client distinguishes timeouts and network failures without retrying a write', async (t) => {
  const errors = [new DOMException('', 'TimeoutError'), new Error('Network failure')]
  const outbound = t.mock.method(globalThis, 'fetch', async () => {
    throw errors.shift()
  })
  await assert.rejects(api('tickets', 'POST', {}), /timed out/)
  await assert.rejects(api('tickets', 'POST', {}), /Cannot reach/)
  assert.equal(outbound.mock.callCount(), 2)
})

test('a missing or malformed inbox never replaces the last good list', async (t) => {
  const ticket = sampleTickets()[0]
  const responses = [
    new Response(null, { status: 204 }),
    Response.json({ tickets: null }),
    Response.json({ tickets: [{ ...ticket, history: null }] }),
    Response.json({ tickets: [ticket], ai: false }),
  ]
  t.mock.method(globalThis, 'fetch', async () => responses.shift())
  for (let i = 0; i < 3; i++) await assert.rejects(api('tickets'), /invalid response/)
  assert.deepEqual(await api('tickets'), { tickets: [ticket], ai: false })
})
