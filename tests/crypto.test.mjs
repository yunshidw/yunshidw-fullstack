import test from 'node:test'
import assert from 'node:assert/strict'
import { createDecipheriv } from 'node:crypto'
import { eapiEncrypt, md5Hex } from '../api/crypto.js'

test('MD5 matches RFC 1321 test vectors', () => {
  assert.equal(md5Hex(''), 'd41d8cd98f00b204e9800998ecf8427e')
  assert.equal(md5Hex('a'), '0cc175b9c0f1b6a831c399e269772661')
  assert.equal(md5Hex('abc'), '900150983cd24fb0d6963f7d28e17f72')
  assert.equal(md5Hex('message digest'), 'f96b697d7cb7938d525a2f31aaf161d0')
  assert.equal(md5Hex('abcdefghijklmnopqrstuvwxyz'), 'c3fcd3d76192e4007dfb496cca67e13b')
})

test('eapi payload decrypts to the documented envelope', async () => {
  const uri = '/api/song/enhance/player/url/v1'
  const data = {
    ids: '[186016]',
    level: 'lossless',
    encodeType: 'flac',
    header: { os: 'iPhone OS', appver: '9.0.90', MUSIC_U: 'test' },
  }
  const params = await eapiEncrypt(uri, data)
  assert.match(params, /^[0-9A-F]+$/)
  assert.equal(params.length % 32, 0)

  const decipher = createDecipheriv('aes-128-ecb', Buffer.from('e82ckenh8dichen8'), null)
  const plain = Buffer.concat([decipher.update(Buffer.from(params, 'hex')), decipher.final()]).toString('utf8')
  const [gotUri, body, digest] = plain.split('-36cd479b6b5-')
  assert.equal(gotUri, uri)
  assert.deepEqual(JSON.parse(body), data)
  assert.equal(digest, md5Hex(`nobody${uri}use${body}md5forencrypt`))
})
