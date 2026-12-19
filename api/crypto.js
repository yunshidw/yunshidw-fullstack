/**
 * Small crypto helpers for optional eapi requests.
 * Uses WebCrypto for AES so the same code runs in Node.js and Workers; MD5 is
 * implemented locally because WebCrypto does not provide it.
 */

const encoder = new TextEncoder()

function rotl(value, count) {
  return (value << count) | (value >>> (32 - count))
}

const MD5_SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]

// K[i] = floor(abs(sin(i + 1)) * 2^32)
const MD5_K = Array.from({ length: 64 }, (_, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 0x100000000) >>> 0)

function md5Bytes(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const bitLength = bytes.length * 8
  const paddedLength = (((bytes.length + 8) >>> 6) + 1) << 6
  const padded = new Uint8Array(paddedLength)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLength - 8, bitLength >>> 0, true)
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 0x100000000) >>> 0, true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  for (let offset = 0; offset < paddedLength; offset += 64) {
    const words = new Uint32Array(16)
    for (let i = 0; i < 16; i += 1) words[i] = view.getUint32(offset + i * 4, true)
    let a = a0
    let b = b0
    let c = c0
    let d = d0

    for (let i = 0; i < 64; i += 1) {
      let f
      let g
      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) % 16
      }
      const temp = d
      d = c
      c = b
      const sum = (a + f + MD5_K[i] + words[g]) | 0
      b = (b + rotl(sum, MD5_SHIFTS[i])) | 0
      a = temp
    }

    a0 = (a0 + a) | 0
    b0 = (b0 + b) | 0
    c0 = (c0 + c) | 0
    d0 = (d0 + d) | 0
  }

  const out = new Uint8Array(16)
  const outView = new DataView(out.buffer)
  outView.setUint32(0, a0 >>> 0, true)
  outView.setUint32(4, b0 >>> 0, true)
  outView.setUint32(8, c0 >>> 0, true)
  outView.setUint32(12, d0 >>> 0, true)
  return out
}

function bytesToHex(bytes) {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

export function md5Hex(input) {
  const bytes = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input)
  return bytesToHex(md5Bytes(bytes))
}

async function getSubtle() {
  // Node.js 20+ and Cloudflare Workers both expose WebCrypto globally. Keeping
  // this Node-free lets the same source be bundled into a single-file Worker
  // without unresolved "node:*" dynamic imports.
  if (globalThis.crypto?.subtle) return globalThis.crypto.subtle
  throw new Error('当前运行时缺少 WebCrypto 支持，请使用 Node.js 20+ 或 Cloudflare Workers')
}

/** AES-128-ECB with PKCS#7 padding, built from single-block AES-CBC calls. */
async function aesEcbEncrypt(plainBytes, keyBytes) {
  const subtle = await getSubtle()
  const key = await subtle.importKey('raw', keyBytes, { name: 'AES-CBC' }, false, ['encrypt'])
  const blockSize = 16
  const padding = blockSize - (plainBytes.length % blockSize)
  const padded = new Uint8Array(plainBytes.length + padding)
  padded.set(plainBytes)
  padded.fill(padding, plainBytes.length)
  const iv = new Uint8Array(16)
  const out = new Uint8Array(padded.length)
  for (let offset = 0; offset < padded.length; offset += blockSize) {
    const block = padded.subarray(offset, offset + blockSize)
    const encrypted = new Uint8Array(await subtle.encrypt({ name: 'AES-CBC', iv }, key, block))
    out.set(encrypted.subarray(0, blockSize), offset)
  }
  return out
}

/**
 * Encrypt eapi parameters.
 * @param {string} uri e.g. "/api/song/enhance/player/url/v1"
 * @param {object} data payload (including the `header` object)
 * @returns {Promise<string>} uppercase hex ciphertext for `params=`
 */
export async function eapiEncrypt(uri, data) {
  const text = JSON.stringify(data)
  const digest = md5Hex(`nobody${uri}use${text}md5forencrypt`)
  const payload = `${uri}-36cd479b6b5-${text}-36cd479b6b5-${digest}`
  const encrypted = await aesEcbEncrypt(encoder.encode(payload), encoder.encode('e82ckenh8dichen8'))
  return bytesToHex(encrypted).toUpperCase()
}
