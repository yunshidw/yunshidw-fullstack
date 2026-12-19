const base = process.env.API_BASE || 'http://127.0.0.1:8787/api'
async function call(path, body) {
  const r = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  })
  const j = await r.json().catch(() => null)
  console.log(path, r.status, 'code=', j?.code, j?.msg || j?.message || '')
  return j
}
const health = await fetch(base + '/health').then((r) => r.json())
console.log('health', health)
const s = await call('/cloudsearch', { keywords: '晴天 周杰伦', type: 1, limit: 5, offset: 0 })
console.log('songs', s?.result?.songs?.map((x) => `${x.id} ${x.name} / ${x.ar?.map((a) => a.name).join('/')}`))
const pl = await call('/playlist/track/all', { id: '3778678', limit: 3, offset: 0 })
console.log('playlist songs', pl?.songs?.map((x) => x.name), 'total', pl?.total)
const al = await call('/album', { id: '32311' })
console.log('album', al?.album?.name, al?.songs?.length)
const ar = await call('/artists', { id: '6452' })
console.log('artist', ar?.artist?.name, 'hot', ar?.hotSongs?.length)
const ars = await call('/artist/songs', { id: '6452', limit: 2, offset: 0 })
console.log('artist songs', ars?.songs?.map((x) => x.name), 'total', ars?.total)
const lr = await call('/lyric/new', { id: '2668397359' })
console.log('lyric', lr?.lrc?.lyric?.slice(0, 60), 'trans', lr?.tlyric?.lyric?.slice(0, 40))
const cm = await call('/comment/music', { id: '2668397359', limit: 2, offset: 0 })
console.log('comments', cm?.code, 'total', cm?.total, 'hot', cm?.hotComments?.length, 'items', cm?.comments?.length)
const cmPost = await call('/comment', { t: 1, type: 0, id: '2668397359', content: 'test' })
console.log('comment post without cookie', cmPost?.code, cmPost?.msg || cmPost?.message)
const url = await call('/song/download/url/v1', { id: '2668397359', level: 'exhigh' })
const d = url?.data?.[0]
console.log('download url', d && { hasUrl: !!d.url, br: d.br, type: d.type, size: d.size, trial: d.freeTrialInfo })
const url2 = await call('/song/url/v1', { id: '2668397359', level: 'lossless' })
const d2 = url2?.data?.[0]
console.log('lossless anonymous', d2 && { hasUrl: !!d2.url, br: d2.br, type: d2.type, size: d2.size, trial: d2.freeTrialInfo })

// The /audio relay is used when a CDN edge omits CORS headers (often for FLAC).
if (d?.url) {
  const proxied = await fetch(`${base}/audio?url=${encodeURIComponent(d.url)}`)
  const reader = proxied.body?.getReader()
  const firstChunk = await reader?.read()
  console.log('/audio relay', {
    status: proxied.status,
    cors: proxied.headers.get('access-control-allow-origin'),
    type: proxied.headers.get('content-type'),
    firstBytes: firstChunk?.value?.length || 0,
  })
  await reader?.cancel().catch(() => {})
}
const qr = await call('/login/qr/key', {})
console.log('qr', qr?.data?.unikey)
if (qr?.data?.unikey) {
  const chk = await call('/login/qr/check', { key: qr.data.unikey })
  console.log('qr check', chk?.code, chk?.message)
}
const acc = await call('/user/account', {})
console.log('account', acc?.code, acc?.profile, acc?.account)
