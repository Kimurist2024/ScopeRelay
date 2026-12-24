import type { IncomingMessage, ServerResponse } from 'node:http'
import { Store, StoreError } from './store.ts'
import { GitHubError, searchGitHub } from './github.ts'
import { DraftError, draftReply } from './draft.ts'

export function sendJson(res: ServerResponse, status: number, body: unknown) {
  res
    .writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    .end(JSON.stringify(body))
}

async function readInput(req: IncomingMessage) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new StoreError(415, 'JSON 形式で送信してください。')
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > 96 * 1024) {
      req.resume()
      throw new StoreError(413, '送信内容が大きすぎます。')
    }
    chunks.push(chunk)
  }
  try {
    const obj = JSON.parse(Buffer.concat(chunks).toString())
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj
  } catch {
    /* invalid JSON */
  }
  throw new StoreError(400, '入力形式を確認してください。')
}

export async function handleApi(req: IncomingMessage, res: ServerResponse, store: Store, model: string) {
  const route = req.method + ' ' + req.url
  try {
    if (route === 'GET /api/tickets') {
      return sendJson(res, 200, { tickets: store.list(), ai: !!model })
    }
    if (req.method === 'GET') return sendJson(res, 404, { error: '該当する操作がありません。' })
    const data = await readInput(req)
    if (route === 'POST /api/tickets') return sendJson(res, 201, store.create(data))
    const update = /^PATCH \/api\/tickets\/(\d+)$/.exec(route)
    if (update) return sendJson(res, 200, store.change(Number(update[1]), data))
    if (route === 'DELETE /api/samples') {
      store.clearSamples()
      return sendJson(res, 200, { ok: true })
    }
    if (route === 'POST /api/github')
      return sendJson(res, 200, await searchGitHub(data.repository, data.keyword))
    if (route === 'POST /api/draft') return sendJson(res, 200, { reply: await draftReply(model, data) })
    sendJson(res, 404, { error: '該当する操作がありません。' })
  } catch (e) {
    if (e instanceof StoreError || e instanceof GitHubError || e instanceof DraftError) {
      sendJson(res, e.status, { error: e.message })
    } else {
      sendJson(res, 500, { error: '処理できませんでした。サーバーの状態を確認してください。' })
    }
  }
}
