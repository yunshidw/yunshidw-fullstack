import test from 'node:test'
import assert from 'node:assert/strict'
import { audioUrlCandidates } from '../pwa/js/queue.js'

const FLAC_ON_UNFRIENDLY_HOST =
  'http://m804.music.126.net/20261216180000/abc/ymusic/obj/test.flac?vuutv=abc%2Bdef&cdntag=x'

test('broken FLAC host gets CORS-friendly sibling URLs with the same signed path', () => {
  const candidates = audioUrlCandidates(FLAC_ON_UNFRIENDLY_HOST)
  assert.equal(candidates.length, 4)
  assert.equal(candidates[0], 'https://m801.music.126.net/20261216180000/abc/ymusic/obj/test.flac?vuutv=abc%2Bdef&cdntag=x')
  assert.ok(candidates.every((url) => url.startsWith('https://')))
  assert.ok(candidates.every((url) => url.includes('/20261216180000/abc/ymusic/obj/test.flac?vuutv=abc%2Bdef&cdntag=x')))
  assert.ok(!candidates.some((url) => url.includes('m804.music.126.net')))
})

test('a CORS-friendly original host is not repeated in the fallback list', () => {
  const candidates = audioUrlCandidates('https://m801.music.126.net/path/song.mp3?x=1')
  assert.ok(candidates.length > 0)
  assert.ok(!candidates.some((url) => url.startsWith('https://m801.music.126.net/')))
})

test('non-NetEase hosts are not rewritten', () => {
  assert.deepEqual(audioUrlCandidates('https://example.com/song.flac'), [])
  assert.deepEqual(audioUrlCandidates('not a url'), [])
})
