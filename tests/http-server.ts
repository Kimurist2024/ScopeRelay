import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import type { TestContext } from 'node:test'

/** Use a fresh port per test, preserving the transport when upstream fetch is mocked. */
export async function serve(t: TestContext, handle: RequestListener) {
  const server = createServer(handle)
  t.after(() => server[Symbol.asyncDispose]())
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing local port.')
  const request = globalThis.fetch
  return (path: string, init?: RequestInit) => request(`http://127.0.0.1:${address.port}${path}`, init)
}
