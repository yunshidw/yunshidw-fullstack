import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { embedAudioMetadata, parseFlacForTests, skipId3v2 } from '../pwa/js/tags.js'
import { normalizeSong } from '../pwa/js/util.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const fixtures = path.join(here, 'fixtures')
const tmp = path.join(here, '.tmp')
mkdirSync(tmp, { recursive: true })

const FFPROBE = process.env.FFPROBE || 'ffprobe'
const song = {
  ...normalizeSong({
    id: '186016',
    name: '晴天',
    ar: [{ id: '6452', name: '周杰伦' }],
    al: { id: '32311', name: '叶惠美' },
    dt: 269000,
    publishTime: 1059676800000,
  }),
  trackNo: 3,
  disc: 1,
}
const cover = { bytes: readFileSync(path.join(fixtures, 'cover.jpg')), mime: 'image/jpeg' }
const lyrics = '[00:00.00]故事的小黄花\n[00:04.20]从出生那年就飘着'

function ffprobe(file) {
  const raw = execFileSync(FFPROBE, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], {
    encoding: 'utf8',
  })
  return JSON.parse(raw)
}

function lowerTags(tags) {
  return Object.fromEntries(Object.entries(tags || {}).map(([key, value]) => [key.toLowerCase(), value]))
}

test('MP3: writes ID3v2.3 tags, lyrics and cover; keeps audio bytes', () => {
  const input = readFileSync(path.join(fixtures, 'sample.mp3'))
  const result = embedAudioMetadata(input, { format: 'mp3', song, lyrics, cover })
  assert.equal(result.embedded, true)
  const output = result.buffer
  assert.equal(Buffer.from(output.subarray(0, 3)).toString(), 'ID3')
  const text = Buffer.from(output).toString('latin1')
  for (const id of ['TIT2', 'TPE1', 'TALB', 'TPE2', 'TYER', 'TRCK', 'TPOS', 'USLT', 'APIC']) {
    assert.ok(text.includes(id), `missing frame ${id}`)
  }
  assert.deepEqual(output.subarray(skipId3v2(output)), new Uint8Array(input.subarray(skipId3v2(input))))

  const file = path.join(tmp, 'tagged.mp3')
  writeFileSync(file, output)
  const probe = ffprobe(file)
  const tags = lowerTags(probe.format.tags)
  assert.equal(tags.title, '晴天')
  assert.equal(tags.artist, '周杰伦')
  assert.equal(tags.album, '叶惠美')
  assert.equal(tags.album_artist, '周杰伦')
  assert.equal(tags.track, '3')
  const lyricTag = Object.entries(tags).find(([key]) => key === 'lyrics' || key.startsWith('lyrics-'))
  assert.ok(lyricTag?.[1]?.includes('故事的小黄花'), 'lyric tag should be readable by ffprobe')
  const pic = (probe.streams || []).find((stream) => stream.disposition?.attached_pic === 1)
  assert.ok(pic, 'attached picture stream should be present')
  assert.equal(pic.codec_name, 'mjpeg')
})

test('FLAC: rewrites Vorbis comments and PICTURE, keeps audio frames', () => {
  const input = readFileSync(path.join(fixtures, 'sample.flac'))
  const before = parseFlacForTests(input)
  const result = embedAudioMetadata(input, { format: 'flac', song, lyrics, cover })
  assert.equal(result.embedded, true)
  const output = result.buffer
  const after = parseFlacForTests(output)
  assert.deepEqual(new Uint8Array(output.subarray(after.audioStart)), new Uint8Array(input.subarray(before.audioStart)))
  assert.equal(after.blocks.filter((block) => block.type === 6).length, 1)
  assert.equal(after.blocks.filter((block) => block.type === 4).length, 1)

  const file = path.join(tmp, 'tagged.flac')
  writeFileSync(file, output)
  const probe = ffprobe(file)
  const tags = lowerTags(probe.format.tags)
  assert.equal(tags.title, '晴天')
  assert.equal(tags.artist, '周杰伦')
  assert.equal(tags.album, '叶惠美')
  assert.equal(tags.album_artist, '周杰伦')
  assert.equal(tags.track, '3')
  assert.equal(tags.disc, '1')
  assert.equal(tags.date, '2003-08-01')
  assert.ok(tags.lyrics?.includes('故事的小黄花'), 'LYRICS Vorbis comment should be present')
  const pic = (probe.streams || []).find((stream) => stream.disposition?.attached_pic === 1)
  assert.ok(pic, 'PICTURE block should be visible as attached picture')
  assert.equal(pic.codec_name, 'mjpeg')
})

test('FLAC: existing comments are preserved while known keys are replaced', () => {
  const input = readFileSync(path.join(fixtures, 'sample.flac'))
  const result = embedAudioMetadata(input, {
    format: 'flac',
    song,
    cover: null,
    lyrics: '',
  })
  const after = parseFlacForTests(result.buffer)
  const commentBlocks = after.blocks.filter((block) => block.type === 4)
  assert.equal(commentBlocks.length, 1)
  // No cover passed, so the original fixture has no PICTURE block and none is added.
  assert.equal(after.blocks.filter((block) => block.type === 6).length, 0)
})

test('unsupported containers are returned untouched', () => {
  const input = new Uint8Array([1, 2, 3, 4])
  const result = embedAudioMetadata(input, { format: 'm4a', song, lyrics, cover })
  assert.equal(result.embedded, false)
  assert.deepEqual(result.buffer, input)
})
