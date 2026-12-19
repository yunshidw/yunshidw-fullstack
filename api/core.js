/**
 * 云拾 · NetEase API gateway
 * ---------------------------------------------------------------------------
 * A tiny, dependency-free, NCMAPI-compatible gateway. It only relays a small
 * subset of NetEase's public web endpoints and adds CORS headers. Cookies are
 * forwarded to NetEase for the current request and are never stored or logged.
 *
 * Runs on Node.js >= 20 (global fetch + WebCrypto) and Cloudflare Workers alike.
 */

import { eapiEncrypt } from './crypto.js'

const UPSTREAM = 'https://music.163.com'
const EAPI_UPSTREAM = 'https://interface.music.163.com'
const UA =
  'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/3.1.29.205117'
const EAPI_UA = 'NeteaseMusic 9.0.90/5038 (iPhone; iOS 16.2; zh_CN)'
const VERSION = '1.2.0'
const LOSSLESS_LEVELS = new Set(['lossless', 'hires', 'jyeffect', 'sky', 'jymaster'])
const AUDIO_HOST_PATTERNS = [
  /(^|\.)music\.126\.net$/i,
  /(^|\.)music\.163\.com$/i,
  /(^|\.)nosdn\.127\.net$/i,
]

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Netease-Cookie',
  'Access-Control-Max-Age': '86400',
}

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS,
      ...extraHeaders,
    },
  })
}

function cleanCookie(value) {
  if (!value || typeof value !== 'string') return ''
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, 8192)
}

function cookieFrom(request, params) {
  return cleanCookie(params.cookie || request.headers.get('x-netease-cookie') || '')
}

function requireId(value, name = 'id') {
  if (value === undefined || value === null || value === '') {
    throw new HttpError(400, `缺少参数 ${name}`)
  }
  const id = String(value).trim()
  if (!/^\d+$/.test(id)) throw new HttpError(400, `参数 ${name} 必须是数字 ID`)
  return id
}

function numeric(value, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(n)))
}

async function upstream(path, data = {}, cookie = '') {
  const headers = {
    'Content-Type': 'application/x-www-form-urlencoded',
    Referer: 'https://music.163.com/',
    Origin: 'https://music.163.com',
    'User-Agent': UA,
  }
  if (cookie) headers.Cookie = cookie

  const body = new URLSearchParams()
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null) continue
    body.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value))
  }

  let response
  try {
    response = await fetch(UPSTREAM + path, {
      method: 'POST',
      headers,
      body: body.toString(),
      signal: AbortSignal.timeout(20000),
    })
  } catch (error) {
    throw new HttpError(502, `无法连接网易云音乐：${error?.message || '网络错误'}`)
  }

  const text = await response.text()
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    if (response.status === 301 || response.status === 302) {
      throw new HttpError(502, '网易云音乐要求额外验证，请稍后重试')
    }
    throw new HttpError(502, `网易云音乐返回了无法解析的内容（HTTP ${response.status}）`)
  }
  return { body: parsed, headers: response.headers, status: response.status }
}

function parseCookie(cookie) {
  const map = {}
  for (const part of String(cookie || '').split(';')) {
    const index = part.indexOf('=')
    if (index <= 0) continue
    const key = part.slice(0, index).trim()
    if (key) map[key] = part.slice(index + 1).trim()
  }
  return map
}

function hasMusicU(cookie) {
  return Boolean(parseCookie(cookie).MUSIC_U)
}

function randomDeviceId() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().replaceAll('-', '')
  } catch {
    // fall through
  }
  let value = ''
  while (value.length < 32) value += Math.random().toString(16).slice(2)
  return value.slice(0, 32)
}

function eapiHeaderCookie(cookie) {
  const map = parseCookie(cookie)
  const header = {
    osver: map.osver || '16.2',
    deviceId: map.deviceId || map.sDeviceId || randomDeviceId(),
    os: map.os || 'iPhone OS',
    appver: map.appver || '9.0.90',
    versioncode: map.versioncode || '140',
    mobilename: map.mobilename || '',
    buildver: map.buildver || String(Date.now()).slice(0, 10),
    resolution: map.resolution || '1920x1080',
    __csrf: map.__csrf || '',
    channel: map.channel || 'distribution',
    requestId: `${Date.now()}_${String(Math.floor(Math.random() * 1000)).padStart(4, '0')}`,
  }
  if (map.MUSIC_U) header.MUSIC_U = map.MUSIC_U
  if (map.MUSIC_A) header.MUSIC_A = map.MUSIC_A
  if (map.NMTID) header.NMTID = map.NMTID
  return header
}

function serializeCookie(header) {
  return Object.entries(header)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('; ')
}

/**
 * Some high-quality streams are more reliable through the eapi endpoint.
 * This is used only as a fallback/upgrade path when the plain web endpoint
 * has no URL or returns a non-FLAC stream for a lossless request.
 */
async function upstreamEapi(uri, data, cookie) {
  const header = eapiHeaderCookie(cookie)
  let params
  try {
    params = await eapiEncrypt(uri, { ...data, header })
  } catch (error) {
    throw new HttpError(500, `eapi 加密失败：${error?.message || '未知错误'}`)
  }
  let response
  try {
    response = await fetch(EAPI_UPSTREAM + '/eapi' + uri.replace(/^\/api/, ''), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: serializeCookie(header),
        'User-Agent': EAPI_UA,
        Referer: 'https://music.163.com/',
        Origin: 'https://music.163.com',
      },
      body: `params=${params}`,
      signal: AbortSignal.timeout(20000),
    })
  } catch (error) {
    throw new HttpError(502, `eapi 请求失败：${error?.message || '网络错误'}`)
  }
  const text = await response.text()
  try {
    return JSON.parse(text)
  } catch {
    throw new HttpError(502, `eapi 返回了无法解析的内容（HTTP ${response.status}）`)
  }
}

function playerUrlQuality(body) {
  const info = body?.data?.[0]
  if (!info?.url) return null
  return {
    format: String(info.type || '').toLowerCase(),
    hasTrial: Boolean(info.freeTrialInfo),
  }
}

function shouldUpgradeWithEapi(body, ids, level, cookie) {
  if (!hasMusicU(cookie)) return false
  const quality = playerUrlQuality(body)
  if (!quality) return true
  if (LOSSLESS_LEVELS.has(level) && (quality.format !== 'flac' || quality.hasTrial)) return true
  return false
}

async function fetchPlayerUrlEapi(ids, level, cookie) {
  return upstreamEapi('/api/song/enhance/player/url/v1', {
    ids: '[' + ids.join(',') + ']',
    level,
    encodeType: 'flac',
  }, cookie)
}

function readSetCookies(headers) {
  let raw = []
  if (typeof headers.getSetCookie === 'function') {
    try {
      raw = headers.getSetCookie()
    } catch {
      raw = []
    }
  }
  if (!raw.length) {
    const combined = headers.get('set-cookie') || ''
    if (combined) raw = combined.split(/,(?=\s*[^;,=\s]+=)/)
  }
  return raw
    .map((item) => String(item).split(';')[0].trim())
    .filter((item) => item && !item.startsWith('__SN') && item.includes('='))
}

function authCookieString(headers) {
  return readSetCookies(headers)
    .filter((item) => /^(MUSIC_U|__csrf|MUSIC_A|NMTID|_ntes_nuid|_ntes_nnid|WNMCID|WEVNSM|os|appver|osver|deviceId|channel)=/.test(item))
    .join('; ')
}

async function handleCloudSearch(params, cookie) {
  const keywords = String(params.keywords ?? params.s ?? '').trim()
  if (!keywords) throw new HttpError(400, '缺少搜索关键词')
  const { body } = await upstream(
    '/api/cloudsearch/pc',
    {
      s: keywords,
      type: numeric(params.type, 1, 1, 2000),
      limit: numeric(params.limit, 30, 1, 100),
      offset: numeric(params.offset, 0, 0, 100000),
      total: true,
    },
    cookie,
  )
  return json(normalizeSearch(body))
}

/**
 * Keep the NCMAPI search shape. Some upstream variants wrap results slightly
 * differently, so make sure `result` is always an object.
 */
function normalizeSearch(body) {
  const out = { ...body }
  out.result = out.result && typeof out.result === 'object' ? out.result : {}
  return out
}

async function handleSongDetail(params, cookie) {
  const rawIds = Array.isArray(params.ids) ? params.ids.join(',') : String(params.ids ?? '')
  const ids = rawIds
    .split(',')
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id))
    .slice(0, 1000)
  if (!ids.length) throw new HttpError(400, '缺少歌曲 ID')
  const c = '[' + ids.map((id) => `{"id":${id}}`).join(',') + ']'
  const { body } = await upstream('/api/v3/song/detail', { c }, cookie)
  return json(body)
}

async function getPlaylistTrackIds(id, cookie) {
  const { body } = await upstream('/api/v6/playlist/detail', { id, n: 100000, s: 8 }, cookie)
  if (body.code && Number(body.code) !== 200) return { error: body }
  const playlist = body.playlist || {}
  const ids = Array.isArray(playlist.trackIds)
    ? playlist.trackIds.map((item) => String(item.id))
    : (playlist.tracks || []).map((item) => String(item.id))
  return { playlist, ids }
}

async function handlePlaylistDetail(params, cookie) {
  const id = requireId(params.id)
  const { body } = await upstream(
    '/api/v6/playlist/detail',
    { id, n: numeric(params.n, 100000, 1, 100000), s: numeric(params.s, 8, 0, 100) },
    cookie,
  )
  return json(body)
}

async function handlePlaylistTrackAll(params, cookie) {
  const id = requireId(params.id)
  const { playlist, ids, error } = await getPlaylistTrackIds(id, cookie)
  if (error) return json(error)
  if (!ids.length) {
    return json({ code: 200, songs: playlist.tracks || [], privileges: [], playlist: undefined })
  }
  const offset = numeric(params.offset, 0, 0, 1000000)
  const limit = numeric(params.limit, 1000, 1, 5000)
  const slice = ids.slice(offset, offset + limit)
  const songs = []
  const privileges = []
  for (let i = 0; i < slice.length; i += 400) {
    const chunk = slice.slice(i, i + 400)
    const c = '[' + chunk.map((songId) => `{"id":${songId}}`).join(',') + ']'
    const { body } = await upstream('/api/v3/song/detail', { c }, cookie)
    if (body.code && Number(body.code) !== 200) return json(body)
    songs.push(...(body.songs || []))
    privileges.push(...(body.privileges || []))
  }
  return json({ code: 200, songs, privileges, total: ids.length })
}

async function handleAlbum(params, cookie) {
  const id = requireId(params.id)
  const { body } = await upstream(`/api/v1/album/${id}`, {}, cookie)
  return json(body)
}

async function handleArtist(params, cookie) {
  const id = requireId(params.id)
  const { body } = await upstream(`/api/v1/artist/${id}`, {}, cookie)
  return json(body)
}

async function handleArtistTop(params, cookie) {
  const id = requireId(params.id)
  const { body } = await upstream('/api/artist/top/song', { id }, cookie)
  return json(body)
}

async function handleArtistSongs(params, cookie) {
  const id = requireId(params.id)
  const { body } = await upstream(
    '/api/v1/artist/songs',
    {
      id,
      private_cloud: 'true',
      work_type: 1,
      order: params.order === 'time' ? 'time' : 'hot',
      offset: numeric(params.offset, 0, 0, 1000000),
      limit: numeric(params.limit, 100, 1, 300),
    },
    cookie,
  )
  return json(body)
}

function requestedIds(value) {
  const raw = Array.isArray(value) ? value.join(',') : String(value ?? '')
  const ids = raw
    .split(',')
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id))
  if (!ids.length) throw new HttpError(400, '缺少歌曲 ID')
  return ids
}

function playerUrlData(ids, level, extra = {}) {
  return {
    ids: '[' + ids.join(',') + ']',
    level,
    encodeType: 'flac',
    ...extra,
  }
}

async function fetchPlayerUrl(ids, level, cookie) {
  const { body } = await upstream('/api/song/enhance/player/url/v1', playerUrlData(ids, level), cookie)
  return body
}

async function fetchPlayerUrlBest(ids, level, cookie) {
  let body = await fetchPlayerUrl(ids, level, cookie)
  if (!shouldUpgradeWithEapi(body, ids, level, cookie)) return body
  try {
    const upgraded = await fetchPlayerUrlEapi(ids, level, cookie)
    const next = playerUrlQuality(upgraded)
    const current = playerUrlQuality(body)
    if (next) {
      // Prefer an eapi result if it resolves the missing URL, gives FLAC for
      // a lossless request, or avoids a trial clip.
      if (
        !current ||
        (LOSSLESS_LEVELS.has(level) && next.format === 'flac' && !next.hasTrial) ||
        (current.hasTrial && !next.hasTrial)
      ) {
        body = upgraded
      }
    }
  } catch (error) {
    console.warn('[yunshi-api] eapi upgrade failed:', error?.message || error)
  }
  return body
}

async function handleSongUrlV1(params, cookie) {
  const ids = requestedIds(params.id)
  const level = String(params.level || 'standard')
  const body = await fetchPlayerUrlBest(ids, level, cookie)
  return json(body)
}

async function handleSongDownloadUrlV1(params, cookie) {
  const id = requireId(params.id)
  const level = String(params.level || 'standard')
  let first = null
  try {
    const { body } = await upstream(
      '/api/song/enhance/download/url/v1',
      { id, level, immerseType: params.immerseType || 'c51' },
      cookie,
    )
    first = body
    if (
      Number(body.code) === 200 &&
      Array.isArray(body.data) &&
      body.data[0]?.url &&
      !shouldUpgradeWithEapi(body, [id], level, cookie)
    ) {
      return json(body)
    }
  } catch {
    first = null
  }

  // Fall back to the player endpoint. With a valid SVIP cookie this normally
  // yields the same high quality stream; without one NetEase returns either a
  // trial clip or no URL, which the client reports clearly.
  try {
    const fallback = await fetchPlayerUrlBest([id], level, cookie)
    if (fallback?.data?.[0]?.url) return json(fallback)
    if (first && Number(first.code) === 200) return json(first)
    return json(fallback)
  } catch (error) {
    if (first) return json(first)
    throw error
  }
}

async function handleSongUrl(params, cookie) {
  const ids = requestedIds(params.id)
  const { body } = await upstream(
    '/api/song/enhance/player/url',
    { ids: '[' + ids.join(',') + ']', br: numeric(params.br, 999000, 1, 999000) },
    cookie,
  )
  return json(body)
}

async function handleLyric(params, cookie) {
  const id = requireId(params.id)
  const { body } = await upstream(
    '/api/song/lyric',
    { id, lv: -1, kv: -1, tv: -1, rv: -1, cp: false },
    cookie,
  )
  return json(body)
}

async function handleCommentMusic(params, cookie) {
  const id = requireId(params.id)
  const { body } = await upstream(
    `/api/v1/resource/comments/R_SO_4_${id}`,
    {
      rid: id,
      limit: numeric(params.limit, 20, 1, 100),
      offset: numeric(params.offset, 0, 0, 1000000),
      beforeTime: numeric(params.before, 0, 0, Number.MAX_SAFE_INTEGER),
    },
    cookie,
  )
  return json(body)
}

async function handleCommentHot(params, cookie) {
  const id = requireId(params.id)
  const { body } = await upstream(
    `/api/v1/resource/hotcomments/R_SO_4_${id}`,
    {
      rid: id,
      limit: numeric(params.limit, 20, 1, 100),
      offset: numeric(params.offset, 0, 0, 1000000),
      beforeTime: numeric(params.before, 0, 0, Number.MAX_SAFE_INTEGER),
    },
    cookie,
  )
  return json(body)
}

/**
 * Post a song comment. This mirrors the legacy NCMAPI `/comment` route
 * (`t=1&type=0&id=...&content=...`). It requires a logged-in cookie. NetEase
 * may additionally apply risk-control checks to a particular account; any
 * upstream rejection is passed back to the client unchanged.
 */
async function handleCommentAdd(params, cookie) {
  if (!cookie) throw new HttpError(401, '发布评论需要先登录网易云账号')
  const content = String(params.content || '').trim()
  if (!content) throw new HttpError(400, '评论内容不能为空')
  if (content.length > 2000) throw new HttpError(400, '评论内容过长')
  let threadId = params.threadId ? String(params.threadId) : ''
  if (!threadId) {
    const id = requireId(params.id)
    const type = String(params.type ?? '0')
    if (type !== '0' && type !== 'song') throw new HttpError(400, '目前仅支持给歌曲发布评论')
    threadId = `R_SO_4_${id}`
  }
  const { body } = await upstream(
    '/api/resource/comments/add',
    {
      threadId,
      content,
      resourceType: '0',
      expressionPicId: '-1',
      bubbleId: '-1',
    },
    cookie,
  )
  return json(body)
}

async function handleQrKey(params, cookie) {
  const { body } = await upstream('/api/login/qrcode/unikey', { type: 3 }, cookie)
  if (Number(body.code) !== 200) return json(body)
  return json({ code: 200, data: { code: 200, unikey: body.unikey } })
}

function handleQrCreate(params) {
  const key = String(params.key || '').trim()
  if (!key) throw new HttpError(400, '缺少二维码 key')
  const qrurl = `https://music.163.com/login?codekey=${encodeURIComponent(key)}`
  return json({ code: 200, data: { code: 200, qrurl, qrimg: '' } })
}

async function handleQrCheck(params, cookie) {
  const key = String(params.key || '').trim()
  if (!key) throw new HttpError(400, '缺少二维码 key')
  const { body, headers } = await upstream('/api/login/qrcode/client/login', { key, type: 3 }, cookie)
  const cookieString = authCookieString(headers)
  return json({ ...body, cookie: cookieString || body.cookie || '' })
}

async function handleAccount(params, cookie) {
  const { body } = await upstream('/api/nuser/account/get', {}, cookie)
  return json({
    code: Number(body.code) || 200,
    account: body.account ?? null,
    profile: body.profile ?? null,
    data: body,
    msg: body.msg,
    message: body.message,
  })
}

/**
 * Relay an audio stream through the gateway when the browser cannot read it
 * directly (some NetEase CDN nodes omit CORS headers for FLAC files). Only
 * NetEase CDN hosts are allowed, so this cannot be used as an open proxy.
 */
async function handleAudio(params) {
  const raw = String(params.url || '').trim()
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    throw new HttpError(400, '音频地址格式无效')
  }
  if (!/^https?:$/.test(parsed.protocol) || !AUDIO_HOST_PATTERNS.some((pattern) => pattern.test(parsed.hostname))) {
    throw new HttpError(400, '仅支持网易云 CDN 的音频地址')
  }
  // The CDN accepts HTTPS for all known edge hosts; prefer it to avoid mixed
  // content when the PWA itself is served over HTTPS.
  parsed.protocol = 'https:'
  let upstream
  try {
    upstream = await fetch(parsed.href, {
      method: 'GET',
      headers: {
        Accept: '*/*',
        'Accept-Encoding': 'identity',
        'User-Agent': UA,
        Referer: 'https://music.163.com/',
      },
      signal: AbortSignal.timeout(600000),
    })
  } catch (error) {
    throw new HttpError(502, `音频中转请求失败：${error?.message || '网络错误'}`)
  }
  const headers = new Headers(CORS)
  for (const name of ['content-type', 'content-length', 'accept-ranges', 'content-range', 'last-modified', 'etag']) {
    const value = upstream.headers.get(name)
    if (value) headers.set(name, value)
  }
  headers.set('Cache-Control', 'no-store')
  // Relay upstream error statuses as-is (without their CORS-less headers).
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  })
}

async function handleResolve(params) {
  const target = String(params.url || '').trim()
  let parsed
  try {
    parsed = new URL(target)
  } catch {
    throw new HttpError(400, '链接格式无效')
  }
  const allowed = new Set(['163cn.tv', 'music.163.com', 'y.music.163.com', 'm.music.163.com'])
  if (!/^https?:$/.test(parsed.protocol) || !allowed.has(parsed.hostname)) {
    throw new HttpError(400, '仅支持网易云音乐相关链接')
  }
  try {
    const response = await fetch(parsed.href, {
      redirect: 'follow',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(15000),
    })
    return json({ code: 200, url: response.url || parsed.href })
  } catch (error) {
    throw new HttpError(502, `解析短链接失败：${error?.message || '网络错误'}`)
  }
}

async function route(pathname, params, cookie) {
  switch (pathname) {
    case '/health':
      return json({ ok: true, service: 'yunshi-api', version: VERSION })
    case '/cloudsearch':
    case '/search':
      return handleCloudSearch(params, cookie)
    case '/song/detail':
      return handleSongDetail(params, cookie)
    case '/playlist/detail':
      return handlePlaylistDetail(params, cookie)
    case '/playlist/track/all':
      return handlePlaylistTrackAll(params, cookie)
    case '/album':
      return handleAlbum(params, cookie)
    case '/artists':
      return handleArtist(params, cookie)
    case '/artist/top/song':
      return handleArtistTop(params, cookie)
    case '/artist/songs':
      return handleArtistSongs(params, cookie)
    case '/song/url/v1':
      return handleSongUrlV1(params, cookie)
    case '/song/download/url/v1':
      return handleSongDownloadUrlV1(params, cookie)
    case '/song/url':
      return handleSongUrl(params, cookie)
    case '/lyric':
    case '/lyric/new':
      return handleLyric(params, cookie)
    case '/comment/music':
      return handleCommentMusic(params, cookie)
    case '/comment/hot':
      return handleCommentHot(params, cookie)
    case '/comment':
      if (String(params.t ?? '1') === '0') throw new HttpError(400, '暂不支持删除评论')
      return handleCommentAdd(params, cookie)
    case '/login/qr/key':
      return handleQrKey(params, cookie)
    case '/login/qr/create':
      return handleQrCreate(params)
    case '/login/qr/check':
      return handleQrCheck(params, cookie)
    case '/login/status':
    case '/user/account':
      return handleAccount(params, cookie)
    case '/audio':
      return handleAudio(params)
    case '/resolve':
      return handleResolve(params)
    default:
      throw new HttpError(404, `未知接口：${pathname}`)
  }
}

/**
 * Handle an API request. Accepts paths both with and without an `/api` prefix.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
export async function handleApi(request) {
  try {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS })
    }
    if (request.method !== 'GET' && request.method !== 'POST') {
      throw new HttpError(405, '仅支持 GET / POST')
    }

    const url = new URL(request.url)
    let pathname = url.pathname.replace(/\/+$/, '') || '/'
    if (pathname === '/api') pathname = '/'
    else if (pathname.startsWith('/api/')) pathname = pathname.slice(4)

    const params = {}
    for (const [key, value] of url.searchParams) params[key] = value

    if (request.method === 'POST') {
      const contentType = request.headers.get('content-type') || ''
      const raw = await request.text()
      if (raw) {
        if (contentType.includes('application/json') || /^\s*[{[]/.test(raw)) {
          try {
            const parsed = JSON.parse(raw)
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              Object.assign(params, parsed)
            }
          } catch {
            // Fall back to form encoding below.
            for (const [key, value] of new URLSearchParams(raw)) params[key] = value
          }
        } else {
          for (const [key, value] of new URLSearchParams(raw)) params[key] = value
        }
      }
    }

    const cookie = cookieFrom(request, params)
    return await route(pathname, params, cookie)
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    const message = error instanceof HttpError ? error.message : '服务器内部错误'
    return json({ code: status, msg: message, message }, status)
  }
}

export { HttpError }
