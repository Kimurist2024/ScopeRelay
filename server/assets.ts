import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { methodNotAllowed, problem } from './http.ts'

const types = new Map([
  ['html', 'text/html; charset=utf-8'],
  ['js', 'text/javascript; charset=utf-8'],
  ['css', 'text/css; charset=utf-8'],
  ['svg', 'image/svg+xml'],
  ['woff2', 'font/woff2'],
  ['txt', 'text/plain; charset=utf-8'],
])

export async function serveAsset(req: IncomingMessage, res: ServerResponse, directory: string) {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'",
  )
  const path = req.url?.split('?')[0]
  const target = path === '/' ? '/index.html' : (path ?? '')
  const type = types.get(target.split('.').at(-1)!)
  if (!type || !/^\/(assets\/[\w.-]+|index\.html|mark\.svg|inter-license\.txt)$/.test(target)) {
    return problem(res, 404, 'File not found.')
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return methodNotAllowed(res, ['GET', 'HEAD'])
  }

  // Only Vite's fingerprinted assets have URLs that change with the contents.
  const fingerprinted = /^\/assets\/.+-[\w-]{8,}\.\w+$/.test(target)
  try {
    const body = await readFile(resolve(directory, '.' + target))
    res
      .writeHead(200, {
        'Content-Type': type,
        'Content-Length': body.length,
        'Cache-Control': fingerprinted ? 'public, max-age=31536000, immutable' : 'no-cache',
      })
      .end(body)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return problem(res, 404, 'File not found.')
    problem(res, 500, 'Could not read the file.')
  }
}
