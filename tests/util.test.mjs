import test from 'node:test'
import assert from 'node:assert/strict'
import {
  extractLyrics,
  filenameFromTemplate,
  hasAuthCookie,
  mergeTranslatedLyrics,
  normalizeCookieInput,
  normalizeSong,
  parseNeteaseUrl,
  parseShareText,
  sanitizeFileName,
  sizedImageUrl,
} from '../pwa/js/util.js'

test('parses NetEase song/playlist/album/artist links', () => {
  assert.deepEqual(parseNeteaseUrl('https://music.163.com/song?id=186016'), { type: 'song', id: '186016' })
  assert.deepEqual(parseNeteaseUrl('https://music.163.com/#/playlist?id=3778678&userid=1'), {
    type: 'playlist',
    id: '3778678',
  })
  assert.deepEqual(parseNeteaseUrl('https://y.music.163.com/m/album?id=32311'), { type: 'album', id: '32311' })
  assert.deepEqual(parseNeteaseUrl('https://music.163.com/artist/6452?userid=1'), { type: 'artist', id: '6452' })
  assert.equal(parseNeteaseUrl('https://example.com/song?id=1'), null)
  assert.equal(parseNeteaseUrl('https://music.163.com/song?id=abc'), null)
})

test('extracts the first embedded share URL from Chinese share text', () => {
  const parsed = parseShareText('分享周杰伦的单曲《晴天》: https://music.163.com/song?id=186016&userid=123 (来自@网易云音乐)')
  assert.equal(parsed.type, 'song')
  assert.equal(parsed.id, '186016')
})

test('normalizes songs and image URLs', () => {
  const song = normalizeSong({
    id: 1,
    name: '晴天',
    ar: [{ id: 2, name: '周杰伦' }, { id: 3, name: '测试' }],
    al: { id: 4, name: '叶惠美', picUrl: 'http://p1.music.126.net/a.jpg' },
    dt: 1000,
    fee: 1,
  })
  assert.equal(song.id, '1')
  assert.equal(song.artistNames, '周杰伦 / 测试')
  assert.equal(song.coverUrl, 'https://p1.music.126.net/a.jpg?param=640y640')
  assert.equal(sizedImageUrl('javascript:alert(1)'), '')
  assert.equal(sizedImageUrl('https://p1.music.126.net/a.jpg', 300), 'https://p1.music.126.net/a.jpg?param=300y300')
})

test('sanitizes filenames and applies templates', () => {
  assert.equal(sanitizeFileName('a/b:c*?"<>|d.'), 'a b c d')
  const name = filenameFromTemplate('{track}. {artists} - {title}', {
    name: '晴天',
    artistNames: '周杰伦',
    album: { name: '叶惠美' },
    id: '186016',
    trackNo: 3,
    publishTime: 1059676800000,
  }, 'flac')
  assert.equal(name, '03. 周杰伦 - 晴天.flac')
  assert.ok(filenameFromTemplate('{title}', { name: 'a/b', artistNames: 'x', album: {} }, 'mp3').endsWith('.mp3'))
})

test('cookie normalization and auth detection', () => {
  assert.equal(normalizeCookieInput('MUSIC_U=abc; __csrf=def'), 'MUSIC_U=abc; __csrf=def')
  assert.equal(normalizeCookieInput('Cookie: MUSIC_U=abc'), 'MUSIC_U=abc')
  assert.equal(normalizeCookieInput('just-a-token-value'), 'MUSIC_U=just-a-token-value')
  assert.equal(hasAuthCookie('MUSIC_U=abc; __csrf=def'), true)
  assert.equal(hasAuthCookie('__csrf=def'), false)
})

test('lyrics selection and translation merging', () => {
  const data = {
    lrc: { lyric: '[00:00.00]Hello\n[00:02.00]World' },
    tlyric: { lyric: '[00:00.00]你好\n[00:02.00]世界' },
  }
  assert.equal(extractLyrics(data), '[00:00.00]Hello\n[00:02.00]World')
  assert.equal(extractLyrics(data, { translation: true }), '[00:00.00]Hello\n[00:00.00]你好\n[00:02.00]World\n[00:02.00]世界')
  assert.equal(mergeTranslatedLyrics('[00:00.00]Hello', ''), '[00:00.00]Hello')
  assert.equal(extractLyrics(null), '')
})
