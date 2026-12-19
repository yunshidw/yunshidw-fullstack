import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version
const dir = path.join(root, 'deploy', 'render')

execFileSync(process.execPath, ['tools/build_render_server.mjs'], { cwd: root, stdio: 'pipe' })

test('Render package starts a Node HTTP server with root and /api health routes', { timeout: 20000 }, async (t) => {
  const port = 39000 + Math.floor(Math.random() * 500)
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: dir,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(() => {
    if (!child.killed) child.kill()
  })

  let lastError
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`)
      if (response.ok) {
        assert.deepEqual(await response.json(), { ok: true, service: 'yunshi-api', version })
        const rootResponse = await fetch(`http://127.0.0.1:${port}/api/health`)
        assert.equal(rootResponse.status, 200)
        assert.equal(rootResponse.headers.get('access-control-allow-origin'), '*')
        const rootPath = await fetch(`http://127.0.0.1:${port}/`)
        assert.equal(rootPath.status, 404)
        return
      }
      lastError = new Error(`HTTP ${response.status}`)
    } catch (error) {
      lastError = error
    }
    await delay(150)
  }
  throw new Error(`Render server did not become ready: ${lastError?.message}`)
})
