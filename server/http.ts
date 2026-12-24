import { STATUS_CODES, type IncomingMessage, type ServerResponse } from 'node:http'

/** Messages from this class are safe to show to the caller. */
export class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function sendJson(res: ServerResponse, status: number, body: unknown) {
  const json = JSON.stringify(body)
  const type = status >= 400 ? 'application/problem+json' : 'application/json'
  res
    .writeHead(status, {
      'Content-Type': type + '; charset=utf-8',
      'Content-Length': Buffer.byteLength(json),
      'Cache-Control': 'no-store',
    })
    .end(json)
}

export function problem(res: ServerResponse, status: number, detail: string) {
  // Keep "error" for clients that predate the Problem Details response format.
  sendJson(res, status, {
    type: 'about:blank',
    title: STATUS_CODES[status],
    status,
    detail,
    error: detail,
  })
}

export function methodNotAllowed(res: ServerResponse, allowed: string[]) {
  res.setHeader('Allow', allowed.join(', '))
  problem(res, 405, 'This resource does not support that method.')
}

const maxBytes = 96 * 1024

export async function readInput(req: IncomingMessage): Promise<Record<string, unknown>> {
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') {
    throw new HttpError(415, 'Set Content-Type to application/json.')
  }

  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBytes) {
      req.resume()
      throw new HttpError(413, 'The JSON request body must be 96 KiB or smaller.')
    }
    chunks.push(chunk)
  }

  let value: unknown
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
    value = JSON.parse(text)
  } catch {
    throw new HttpError(400, 'Send valid UTF-8 JSON.')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'Send a JSON object.')
  }
  return value as Record<string, unknown>
}
