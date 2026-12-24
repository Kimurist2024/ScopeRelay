import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleApi, sendJson } from './routes.ts'
import { Store } from './store.ts'
import { sampleTickets } from './samples.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const development = process.argv.includes('--dev')
const port = Number(process.env.PORT || '4173')
const host = '127.0.0.1'
if (!development && !existsSync(resolve(root, 'dist/index.html'))) {
  throw new Error('Run npm run build before npm start.')
}
const directory = resolve(root, process.env.DATA_DIR || 'data')
mkdirSync(directory, { recursive: true, mode: 0o700 })
const store = new Store(
  resolve(directory, 'relay.sqlite'),
  process.env.SEED_DEMO === '0' ? [] : sampleTickets(),
)
const mime = new Map([
  ['html', 'text/html'],
  ['js', 'text/javascript'],
  ['css', 'text/css'],
  ['svg', 'image/svg+xml'],
  ['woff2', 'font/woff2'],
])

const server = createServer(async (req, res) => {
  const path = req.url?.split('?')[0] || '/'
  const authority = req.headers.host || ''
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  if (
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(authority) ||
    (req.headers.origin && req.headers.origin !== 'http://' + authority) ||
    (req.headers['sec-fetch-site'] === 'cross-site' && req.headers['sec-fetch-mode'] !== 'navigate')
  ) {
    sendJson(res, 403, { error: 'ローカルからのみアクセスできます。' })
    return
  }
  if (path.startsWith('/api/')) {
    await handleApi(req, res, store, process.env.OLLAMA_MODEL || '')
    return
  }
  // Never serve a user-defined database or the project tree in production.
  if (vite) {
    if (
      path !== '/' &&
      !/^\/(?:src\/|shared\/|node_modules\/\.vite\/|node_modules\/vite\/dist\/client\/|@vite\/|@react-refresh|@id\/|mark\.svg|index\.html)/.test(
        path,
      )
    ) {
      res.writeHead(404).end()
      return
    }
    vite.middlewares(req, res)
    return
  }
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'",
  )
  const target = path === '/' ? '/index.html' : path
  const type = mime.get(target.split('.').at(-1)!)
  if (type && /^\/(assets\/[\w.-]+|index\.html|mark\.svg)$/.test(target)) {
    try {
      const body = readFileSync(resolve(root, 'dist' + target))
      res.writeHead(200, { 'Content-Type': type }).end(body)
      return
    } catch {
      /* Missing asset after a rebuild. */
    }
  }
  res.writeHead(404).end()
})

const vite = development
  ? await (
      await import('vite')
    ).createServer({
      root,
      server: {
        middlewareMode: true,
        hmr: { server },
        fs: { deny: ['.env', '.env.*', '**/.git/**', '**/data/**', '**/*.sqlite*'] },
      },
      appType: 'spa',
    })
  : null
server.listen(port, host, () => console.log(`ScopeRelay → http://127.0.0.1:${port}`))
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    void vite?.close()
    server.close(() => store.close())
  })
