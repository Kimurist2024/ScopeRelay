import { mkdirSync, existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleApi } from './routes.ts'
import { problem } from './http.ts'
import { serveAsset } from './assets.ts'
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

// Limit Vite's file serving to the client, shared code and development dependencies.
const devFiles = new Set([
  '/',
  '/index.html',
  '/mark.svg',
  '/inter-license.txt',
  '/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  '/@react-refresh',
])
const devAssets = /^\/(?:src|shared|node_modules\/(?:\.vite|vite\/dist\/client)|@vite|@id)\//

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
    problem(res, 403, 'Open ScopeRelay from this computer using its local address.')
    return
  }
  if (path === '/api' || path.startsWith('/api/')) {
    await handleApi(req, res, store, process.env.OLLAMA_MODEL?.trim() || '')
    return
  }
  if (vite && !devFiles.has(path) && !devAssets.test(path)) {
    return problem(res, 404, 'File not found.')
  }
  if (vite) return vite.middlewares(req, res)
  await serveAsset(req, res, resolve(root, 'dist'))
})

async function startVite() {
  const { createServer: createViteServer } = await import('vite')
  return createViteServer({
    root,
    server: {
      middlewareMode: true,
      hmr: { server },
      fs: { deny: ['.env', '.env.*', '**/.git/**', '**/data/**', '**/*.sqlite*'] },
    },
    appType: 'spa',
  })
}

const vite = development ? await startVite() : null
server.listen(port, host, () => console.log(`ScopeRelay → http://127.0.0.1:${port}`))
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    void vite?.close()
    server.close(() => store.close())
  })
