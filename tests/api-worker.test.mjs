import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version
const bundlePath = path.join(root, 'dist', `yunshi-api-worker-${version}.js`)

execFileSync(process.execPath, ['tools/build_api_worker.mjs'], { cwd: root, stdio: 'pipe' })
const worker = (await import(`${pathToFileURL(bundlePath).href}?test=${Date.now()}`)).default

test('API-only worker accepts both root and /api-prefixed API paths with CORS', async () => {
  for (const route of ['/health', '/api/health']) {
    const response = await worker.fetch(new Request(`https://api.example.workers.dev${route}`))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('access-control-allow-origin'), '*')
    assert.deepEqual(await response.json(), { ok: true, service: 'yunshi-api', version })
  }
  const preflight = await worker.fetch(new Request('https://api.example.workers.dev/cloudsearch', { method: 'OPTIONS' }))
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*')
  assert.match(preflight.headers.get('access-control-allow-methods'), /POST/)
})

test('API-only worker has no embedded PWA shell', async () => {
  const rootResponse = await worker.fetch(new Request('https://api.example.workers.dev/'))
  assert.equal(rootResponse.status, 404)
  assert.equal((await rootResponse.json()).code, 404)
})

test('comment routes are exposed and posting without login is rejected locally', async () => {
  const preflight = await worker.fetch(new Request('https://api.example.workers.dev/comment/music', { method: 'OPTIONS' }))
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*')

  const response = await worker.fetch(
    new Request('https://api.example.workers.dev/comment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ t: 1, type: 0, id: '186016', content: '测试评论' }),
    }),
  )
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('access-control-allow-origin'), '*')
  assert.match((await response.json()).msg, /登录/)
})
