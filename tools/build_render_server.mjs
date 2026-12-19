#!/usr/bin/env node
/**
 * Build the API-only single-file Node server used by the Render deployment
 * package in deploy/render/. The generated server is a normal long-running
 * Node HTTP server (not a Worker), so Render can run it with `npm start`.
 *
 * Usage: node tools/build_render_server.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const version = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version
const OUT_DIR = path.join(ROOT, 'deploy', 'render')

function stripModuleSyntax(source) {
  return source
    .replace(/^import\s+[^\n]+$/gm, '')
    .replace(/^export\s*\{[^}]*\}\s*;?\s*$/gm, '')
    .replace(/^export\s+(?=(async\s+)?function|class|const|let|var)/gm, '')
}

const cryptoSource = stripModuleSyntax(readFileSync(path.join(ROOT, 'api', 'crypto.js'), 'utf8'))
const coreSource = stripModuleSyntax(readFileSync(path.join(ROOT, 'api', 'core.js'), 'utf8'))
const combined = `${cryptoSource}\n\n${coreSource}`
if (/^\s*(import|export)\s/m.test(combined)) {
  throw new Error('Module syntax remained after stripping; cannot build the single-file server.')
}

const header = `/**
 * 云拾 · 网易云 API 网关（Render 单文件 Node 版）v${version}
 *
 * 只提供 API，不含 PWA 页面。PWA 可以继续使用 GitHub Pages 上的版本。
 * 启动方式：node server.mjs（Render 上使用 npm start）。
 * 监听 0.0.0.0 与 process.env.PORT，默认 8787，符合 Render 的端口要求。
 */
import http from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

`

const wrapper = `
// ---------------------------------------------------------------------------
// Node HTTP adapter
// ---------------------------------------------------------------------------
const PORT = Number(process.env.PORT) || 8787
const HOST = process.env.HOST || '0.0.0.0'

const server = http.createServer(async (req, res) => {
  try {
    const host = req.headers.host || 'localhost'
    const url = new URL(req.url || '/', 'http://' + host)
    const headers = new Headers()
    for (const [key, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value)
    }
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
    let body
    if (hasBody) {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      body = Buffer.concat(chunks)
    }
    const request = new Request(url, { method: req.method, headers, body })
    const response = await handleApi(request)
    res.writeHead(response.status, Object.fromEntries(response.headers))
    if (response.body) {
      await pipeline(Readable.fromWeb(response.body), res)
    } else {
      res.end()
    }
  } catch (error) {
    console.error('[yunshi-api] request failed:', error && error.message ? error.message : error)
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' })
      res.end(JSON.stringify({ code: 500, msg: '服务器内部错误' }))
    } else {
      res.destroy()
    }
  }
})

server.listen(PORT, HOST, () => {
  console.log('Yunshi API listening on http://' + HOST + ':' + PORT)
})
`

mkdirSync(OUT_DIR, { recursive: true })
writeFileSync(path.join(OUT_DIR, 'server.mjs'), `${header}${combined}\n${wrapper}`)

const packageJson = {
  name: 'yunshi-render-api',
  version,
  private: true,
  type: 'module',
  description: '云拾 · 网易云音乐 API 网关（Render 单文件 Node 部署包）',
  engines: { node: '>=20' },
  scripts: { start: 'node server.mjs' },
}
writeFileSync(path.join(OUT_DIR, 'package.json'), `${JSON.stringify(packageJson, null, 2)}\n`)
console.log(`built ${path.join(OUT_DIR, 'server.mjs')} (${(readFileSync(path.join(OUT_DIR, 'server.mjs')).length / 1024).toFixed(1)} KB)`)
console.log(`built ${path.join(OUT_DIR, 'package.json')}`)
