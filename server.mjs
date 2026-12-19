#!/usr/bin/env node
/**
 * Local all-in-one server: serves the static PWA and the API gateway from one
 * origin. No dependencies, no build step. Node.js >= 20.
 *
 *   node server.mjs            → http://localhost:8787
 *   PORT=9000 node server.mjs  → http://localhost:9000
 */
import http from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createReadStream, existsSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleApi } from './api/core.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'pwa')
const PORT = Number(process.env.PORT) || 8787
const HOST = process.env.HOST || '127.0.0.1'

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
  '.map': 'application/json; charset=utf-8',
}

function securityHeaders() {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
  }
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks)
}

async function handleRequest(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)

  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    const headers = new Headers()
    for (const [key, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value)
    }
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
    const request = new Request(url, {
      method: req.method,
      headers,
      body: hasBody ? await readBody(req) : undefined,
    })
    const response = await handleApi(request)
    res.writeHead(response.status, {
      ...Object.fromEntries(response.headers),
      ...securityHeaders(),
    })
    if (response.body) {
      // Stream API responses so the /audio relay can pass large FLAC files
      // straight through without buffering them in memory.
      await pipeline(Readable.fromWeb(response.body), res)
    } else {
      res.end()
    }
    return
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Method Not Allowed')
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(url.pathname)
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Bad Request')
    return
  }
  if (pathname.endsWith('/')) pathname += 'index.html'
  const filePath = path.resolve(ROOT, `.${pathname}`)
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Forbidden')
    return
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    // Hash routing means there are no server-side routes, but a friendly 404
    // for missing files is clearer than returning index.html for every path.
    res.writeHead(404, {
      'Content-Type': 'text/plain; charset=utf-8',
      ...securityHeaders(),
    })
    res.end('404 Not Found')
    return
  }

  const ext = path.extname(filePath).toLowerCase()
  const type = MIME[ext] || 'application/octet-stream'
  const headers = {
    'Content-Type': type,
    'Content-Length': statSync(filePath).size,
    'Cache-Control': ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=3600',
    ...securityHeaders(),
  }
  res.writeHead(200, headers)
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(filePath).pipe(res)
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error('[server] request failed:', error)
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', ...securityHeaders() })
      res.end(JSON.stringify({ code: 500, msg: 'Internal Server Error' }))
    } else {
      res.end()
    }
  })
})

function lanAddresses() {
  const result = []
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) result.push(entry.address)
    }
  }
  return [...new Set(result)]
}

server.listen(PORT, HOST, () => {
  console.log(`\n  云拾 · 网易云音乐下载\n  → http://localhost:${PORT}\n`)
  if (HOST === '0.0.0.0' || HOST === '::') {
    const addresses = lanAddresses()
    if (addresses.length) {
      console.log('  手机 / 局域网访问（手机需与电脑连接同一个 Wi-Fi）：')
      for (const address of addresses) console.log(`  → http://${address}:${PORT}`)
    } else {
      console.log('  已监听所有网卡，但没有检测到局域网 IPv4 地址。请检查网络连接。')
    }
    console.log('  如果手机打不开：允许 Windows 防火墙放行，或运行 allow-firewall.bat 一次（需要管理员权限）。\n')
  } else {
    console.log('  当前仅本机可访问。手机访问请运行 start-mobile.bat（监听 0.0.0.0）。\n')
  }
  console.log('  按 Ctrl+C 或关闭此窗口即可停止服务。\n')
})

// Give a clearer message when the port is already in use.
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，请用 PORT=其它端口 重新启动。`)
  } else {
    console.error(error)
  }
  process.exitCode = 1
})
