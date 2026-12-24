import type { IncomingMessage, ServerResponse } from 'node:http'
import { type Store, StoreError } from './store.ts'
import { searchGitHub } from './github.ts'
import { draftReply } from './draft.ts'
import { HttpError, methodNotAllowed, problem, readInput, sendJson } from './http.ts'

type Handlers = Record<string, () => void | Promise<void>>

function routes(
  req: IncomingMessage,
  res: ServerResponse,
  store: Store,
  model: string,
): Handlers | undefined {
  const path = req.url?.split('?')[0] ?? ''
  if (path === '/api/tickets') {
    const list = () => sendJson(res, 200, { tickets: store.list(), ai: !!model })
    const create = async () => {
      const ticket = store.create(await readInput(req))
      res.setHeader('Location', '/api/tickets/' + ticket.id)
      sendJson(res, 201, ticket)
    }
    return { GET: list, POST: create }
  }

  const item = /^\/api\/tickets\/(\d+)$/.exec(path)
  if (item) {
    const id = Number(item[1])
    return {
      GET: () => sendJson(res, 200, store.get(id)),
      PATCH: async () => sendJson(res, 200, store.change(id, await readInput(req))),
    }
  }

  if (path === '/api/samples') {
    const clear = async () => {
      // Validate the legacy JSON body when supplied. New clients can omit it.
      if (req.headers['transfer-encoding'] || Number(req.headers['content-length'])) await readInput(req)
      store.clearSamples()
      sendJson(res, 200, { ok: true })
    }
    return { DELETE: clear }
  }

  if (path === '/api/github') {
    const search = async () => {
      const { repository, keyword } = await readInput(req)
      sendJson(res, 200, await searchGitHub(repository, keyword))
    }
    return { POST: search }
  }

  if (path === '/api/draft') {
    const draft = async () => {
      const reply = await draftReply(model, await readInput(req))
      sendJson(res, 200, { reply })
    }
    return { POST: draft }
  }
}

export async function handleApi(req: IncomingMessage, res: ServerResponse, store: Store, model: string) {
  try {
    const handlers = routes(req, res, store, model)
    if (!handlers) return problem(res, 404, 'No API resource matches this path.')
    const method = req.method === 'HEAD' ? 'GET' : (req.method ?? '')
    if (!Object.hasOwn(handlers, method)) {
      const allowed = Object.keys(handlers)
      if (handlers.GET) allowed.push('HEAD')
      return methodNotAllowed(res, allowed)
    }
    await handlers[method]()
  } catch (error) {
    if (error instanceof StoreError || error instanceof HttpError) {
      return problem(res, error.status, error.message)
    }
    problem(res, 500, 'The server could not complete the request.')
  }
}
