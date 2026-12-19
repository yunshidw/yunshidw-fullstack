import test from 'node:test'
import assert from 'node:assert/strict'
import { buildLyrics, parseLrc } from '../pwa/js/player.js'

test('parses LRC timestamps, metadata, multiple timestamps and fractions', () => {
  const parsed = parseLrc(`[ti:测试歌曲]
[ar:测试艺人]
[offset:500]
[00:01.50]第一句
[00:03.250][00:08.5]重复句
[00:05.00]
[00:06.00]第三句`)
  assert.equal(parsed.timed.length, 5)
  assert.deepEqual(
    parsed.timed.map((line) => [line.time, line.text]),
    [
      [1.5, '第一句'],
      [3.25, '重复句'],
      [5, ''],
      [6, '第三句'],
      [8.5, '重复句'],
    ],
  )
  assert.equal(parsed.plain.length, 0)
  assert.equal(parsed.offset, 500)
})

test('merges translated lyrics by timestamp and supports plain text fallback', () => {
  const merged = buildLyrics(
    {
      lrc: { lyric: '[00:01.00]Hello\n[00:02.00]World' },
      tlyric: { lyric: '[00:01.00]你好\n[00:02.00]世界' },
    },
    { translation: true },
  )
  assert.equal(merged.timed, true)
  assert.deepEqual(merged.lines, [
    { time: 1, text: 'Hello', translation: '你好' },
    { time: 2, text: 'World', translation: '世界' },
  ])

  const noTranslation = buildLyrics(
    { lrc: { lyric: '[00:01.00]Hello' }, tlyric: { lyric: '[00:01.00]你好' } },
    { translation: false },
  )
  assert.equal(noTranslation.lines[0].translation, '')

  const plain = buildLyrics({ lrc: { lyric: '第一行\n第二行' } })
  assert.equal(plain.timed, false)
  assert.deepEqual(plain.lines.map((line) => line.text), ['第一行', '第二行'])
})

test('empty lyrics produce an empty lyric list', () => {
  const result = buildLyrics({ lrc: { lyric: '' }, tlyric: { lyric: '' } })
  assert.deepEqual(result.lines, [])
  assert.equal(result.timed, false)
})
