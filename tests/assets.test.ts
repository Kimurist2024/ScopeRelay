import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { serveAsset } from '../server/assets.ts'
import { serve } from './http-server.ts'

test('only fingerprinted files are immutable and only public assets are served', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'scoperelay-assets-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await mkdir(join(dir, 'assets'))
  await writeFile(join(dir, 'index.html'), 'ScopeRelay')
  await writeFile(join(dir, 'assets/index-abcd56_e.js'), 'export {}')
  await writeFile(join(dir, 'inter-license.txt'), 'License')
  await writeFile(join(dir, 'private.txt'), 'Not public')
  const request = await serve(t, (req, res) => serveAsset(req, res, dir))

  const home = await request('/')
  assert.equal(home.headers.get('cache-control'), 'no-cache')
  assert.equal(await home.text(), 'ScopeRelay')
  const script = await request('/assets/index-abcd56_e.js?version=1', { method: 'HEAD' })
  assert.equal(script.headers.get('cache-control'), 'public, max-age=31536000, immutable')
  assert.equal(script.headers.get('content-length'), '9')
  assert.equal(await script.text(), '')
  const license = await request('/inter-license.txt')
  assert.equal(license.headers.get('content-type'), 'text/plain; charset=utf-8')
  assert.equal(license.headers.get('cache-control'), 'no-cache')

  assert.equal((await request('/private.txt')).status, 404)
  assert.equal((await request('/assets/missing.js')).status, 404)
  const failure = await request('/', { method: 'POST' })
  assert.equal(failure.status, 405)
  assert.equal(failure.headers.get('allow'), 'GET, HEAD')
})
