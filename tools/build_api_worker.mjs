#!/usr/bin/env node
/**
 * Build a single-file, API-only Cloudflare Worker for a PWA hosted elsewhere
 * (for example GitHub Pages at https://yunshidw.github.io/).
 *
 * Unlike the all-in-one bundle, this worker answers API routes at both
 * `/health` and `/api/health`, so the PWA's API base should be the worker
 * root URL (no `/api` suffix).
 *
 * Usage: node tools/build_api_worker.mjs
 * Output: dist/yunshi-api-worker-<version>.js
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const version = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version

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
  throw new Error('Module syntax remained after stripping; cannot build a classic Worker bundle.')
}

const banner = `/**
 * 云拾 · 网易云音乐 API 网关（单文件 Cloudflare Worker 版）v${version}
 *
 * 适用于 PWA 部署在 GitHub Pages / 其他静态托管、需要单独补一个 API 的场景。
 * 这个文件不包含前端页面，只提供 /health、/cloudsearch、/song/*、/lyric/new、
 * /login/qr/*、/user/account、/audio 等 API 路由，并已处理 CORS。
 *
 * 部署方法：
 *   1. https://dash.cloudflare.com → Workers & Pages → Create → Create Worker
 *   2. 起名并创建，进入 Edit code，删除默认模板，粘贴本文件全部内容
 *   3. 点击 Deploy，复制 https://<名称>.<子域>.workers.dev
 *   4. 回到已部署的 PWA → 设置 → API 网关，填这个 Worker 根地址（不要加 /api）
 *      例如 https://yunshi-api.yourname.workers.dev
 *   5. 点「测试并保存」，状态变为「已连接 · 云拾网关」即成功
 *
 * Cookie 不会落盘，也不会被记录；Worker 只做请求转发。
 */
`

const output = `${banner}${combined}\n\nexport default {\n  async fetch(request) {\n    return handleApi(request);\n  },\n};\n`
mkdirSync(DIST, { recursive: true })
const outFile = path.join(DIST, `yunshi-api-worker-${version}.js`)
writeFileSync(outFile, output)
// Cloudflare's dashboard editor expects the entry file to be named worker.js.
// Ship an identical copy that can be uploaded/replaced directly.
const uploadDir = path.join(DIST, 'api-worker')
mkdirSync(uploadDir, { recursive: true })
const uploadFile = path.join(uploadDir, 'worker.js')
writeFileSync(uploadFile, output)
console.log(`built ${outFile} (${(output.length / 1024).toFixed(1)} KB)`)
console.log(`built ${uploadFile} (same content, ready to upload as the Worker entry file)`)
