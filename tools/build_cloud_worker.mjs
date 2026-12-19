#!/usr/bin/env node
/**
 * Build a single-file, zero-dependency Cloudflare Worker that contains both
 * the API gateway and the whole PWA (HTML/CSS/JS/icons, base64-embedded).
 *
 * Deploy the generated file from the Cloudflare dashboard:
 *   Workers & Pages → Create Worker → Edit code → paste → Deploy
 *
 * No Pages project, CORS configuration or API address is needed: the PWA and
 * its /api/* routes are served from the same Worker origin and the app
 * auto-detects /api, so no computer is needed after deployment.
 *
 * Usage:
 *   node tools/build_cloud_worker.mjs
 * Output:
 *   dist/yunshi-cloud-worker-<version>.js
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PWA = path.join(ROOT, 'pwa')
const DIST = path.join(ROOT, 'dist')
const version = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

function walk(directory, prefix = '') {
  const results = []
  for (const name of readdirSync(directory).sort()) {
    const full = path.join(directory, name)
    const rel = prefix ? `${prefix}/${name}` : name
    if (statSync(full).isDirectory()) results.push(...walk(full, rel))
    else results.push({ full, rel })
  }
  return results
}

const embedded = {}
// Only runtime files. README/_headers/.nojekyll are deployment conveniences,
// not part of the web app.
const runtimeFiles = [
  'index.html',
  'styles.css',
  'config.js',
  'manifest.webmanifest',
  'sw.js',
  'guide.html',
  ...['js', 'vendor', 'icons'].flatMap((dir) => walk(path.join(PWA, dir), dir).map((file) => file.rel)),
]
for (const rel of runtimeFiles) {
  const full = path.join(PWA, rel)
  const ext = path.extname(rel).toLowerCase()
  embedded[`/${rel}`] = {
    type: MIME[ext] || 'application/octet-stream',
    b64: readFileSync(full).toString('base64'),
  }
}

function stripModuleSyntax(source, label) {
  return source
    .replace(/^import\s+[^\n]+$/gm, '')
    .replace(/^export\s*\{[^}]*\}\s*;?\s*$/gm, '')
    .replace(/^export\s+(?=(async\s+)?function|class|const|let|var)/gm, '')
}

const cryptoSource = stripModuleSyntax(readFileSync(path.join(ROOT, 'api', 'crypto.js'), 'utf8'), 'crypto.js')
const coreSource = stripModuleSyntax(readFileSync(path.join(ROOT, 'api', 'core.js'), 'utf8'), 'core.js')

if (/^\s*(import|export)\s/m.test(cryptoSource + '\n' + coreSource)) {
  throw new Error('Module syntax remained after stripping; cannot build a classic Worker bundle.')
}

const runtime = `
// ---------------------------------------------------------------------------
// Embedded PWA assets. Files are decoded lazily and cached per isolate.
// ---------------------------------------------------------------------------
const EMBEDDED_ASSETS = ${JSON.stringify(embedded)};

const ASSET_BYTES_CACHE = new Map();

function embeddedBytes(assetPath) {
  if (ASSET_BYTES_CACHE.has(assetPath)) return ASSET_BYTES_CACHE.get(assetPath);
  const entry = EMBEDDED_ASSETS[assetPath];
  if (!entry) return null;
  const binary = atob(entry.b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  ASSET_BYTES_CACHE.set(assetPath, bytes);
  return bytes;
}

function assetEntry(assetPath) {
  return EMBEDDED_ASSETS[assetPath] || null;
}

function serveAsset(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const url = new URL(request.url);
  let assetPath = url.pathname;
  if (assetPath === '/') assetPath = '/index.html';
  else if (assetPath.endsWith('/')) assetPath += 'index.html';
  const entry = assetEntry(assetPath);
  if (!entry) {
    return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const noCache = /\\.(html|css|js|webmanifest)$/.test(assetPath) || assetPath === '/config.js';
  const headers = {
    'Content-Type': entry.type,
    'Content-Length': String(embeddedBytes(assetPath).length),
    'Cache-Control': noCache ? 'no-cache' : 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  };
  if (request.method === 'HEAD') return new Response(null, { status: 200, headers });
  return new Response(embeddedBytes(assetPath), { status: 200, headers });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleApi(request);
    }
    return serveAsset(request);
  },
};
`

const banner = `/**
 * 云拾 · 网易云音乐搜索与下载 PWA — 单文件 Cloudflare Worker 版 v${version}
 *
 * 这个文件同时包含 API 网关和完整的 PWA（HTML/CSS/JS/图标），不依赖任何外部模块。
 * 部署方法（手机浏览器即可）：
 *   1. 打开 https://dash.cloudflare.com → Workers & Pages → Create → Create Worker
 *   2. 编辑代码，删除默认内容，粘贴本文件全部内容并 Deploy
 *   3. 用手机打开 Worker 的 https://<name>.<subdomain>.workers.dev 地址
 *   4. 应用会自动连接同源的 /api；可直接安装为 PWA，不再需要电脑
 *
 * 登录：设置 → 扫码登录，截图二维码后在网易云音乐「扫一扫」右上角选择相册识别；
 * 或从其他设备复制登录信息后粘贴到「手动导入 Cookie」。
 * Cookie 只保存在浏览器本地，本 Worker 不存储任何会话或文件。
 */
`

const output = `${banner}${cryptoSource}\n\n${coreSource}\n${runtime}`
const outDir = DIST
mkdirSync(outDir, { recursive: true })
const outFile = path.join(outDir, `yunshi-cloud-worker-${version}.js`)
writeFileSync(outFile, output)
// Cloudflare's dashboard editor expects the Worker entry file to be named
// worker.js. Ship an identically-sized copy that can be uploaded as-is via
// Explorer → right-click → Upload, without needing to paste 0.85 MB of text.
const uploadDir = path.join(DIST, 'cloud-worker')
mkdirSync(uploadDir, { recursive: true })
const uploadFile = path.join(uploadDir, 'worker.js')
writeFileSync(uploadFile, output)
console.log(`built ${outFile} (${(output.length / 1024 / 1024).toFixed(2)} MB, ${Object.keys(embedded).length} embedded assets)`)
console.log(`built ${uploadFile} (same content, ready to upload as the Worker entry file)`)
