import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version
const bundlePath = path.join(root, 'dist', `yunshi-cloud-worker-${version}.js`)

execFileSync(process.execPath, ['tools/build_cloud_worker.mjs'], { cwd: root, stdio: 'pipe' })

const worker = (await import(`${pathToFileURL(bundlePath).href}?test=${Date.now()}`)).default

function dispatch(request) {
  return worker.fetch(request)
}

test('cloud worker embeds and serves the PWA shell from the same origin', async () => {
  const index = await dispatch(new Request('https://example.workers.dev/'))
  assert.equal(index.status, 200)
  assert.equal(index.headers.get('content-type'), 'text/html; charset=utf-8')
  assert.match(await index.text(), /云拾/)

  const sw = await dispatch(new Request('https://example.workers.dev/sw.js'))
  assert.equal(sw.status, 200)
  assert.match(sw.headers.get('content-type'), /javascript/)
  assert.match(await sw.text(), /addEventListener\('fetch'/)

  const manifest = await dispatch(new Request('https://example.workers.dev/manifest.webmanifest'))
  assert.equal(manifest.status, 200)
  assert.match(manifest.headers.get('content-type'), /manifest\+json/)
  assert.equal((await manifest.json()).short_name, '云拾')

  const icon = await dispatch(new Request('https://example.workers.dev/icons/icon-192.png'))
  assert.equal(icon.status, 200)
  assert.equal(icon.headers.get('content-type'), 'image/png')
  assert.ok((await icon.arrayBuffer()).byteLength > 1000)

  const head = await dispatch(new Request('https://example.workers.dev/', { method: 'HEAD' }))
  assert.equal(head.status, 200)
  assert.equal(head.body, null)

  const player = await dispatch(new Request('https://example.workers.dev/js/player.js'))
  assert.equal(player.status, 200)
  assert.match(player.headers.get('content-type'), /javascript/)
  assert.match(await player.text(), /parseLrc/)
})

test('cloud worker handles the same-origin API without external configuration', async () => {
  const health = await dispatch(new Request('https://example.workers.dev/api/health'))
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), { ok: true, service: 'yunshi-api', version })

  const missing = await dispatch(new Request('https://example.workers.dev/not-a-real-file.js'))
  assert.equal(missing.status, 404)

  const apiUnknown = await dispatch(new Request('https://example.workers.dev/api/nope'))
  assert.equal(apiUnknown.status, 404)
  assert.equal((await apiUnknown.json()).code, 404)

  const comment = await dispatch(
    new Request('https://example.workers.dev/api/comment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ t: 1, type: 0, id: '186016', content: '测试' }),
    }),
  )
  assert.equal(comment.status, 401)
  assert.match((await comment.json()).msg, /登录/)
})
