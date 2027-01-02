// Imports product logos for architecture diagrams into lib/mermaid/logos.
// See lib/mermaid/logos/README.md.
//
// Usage:
//   node scripts/import-logos.mjs [name=upstream/path.svg ...] [--from <clone>] [--force]

import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { deflateSync, inflateSync } from 'node:zlib'
import { icons } from '../lib/mermaid/icons.mjs'
import { LOGOS_DIR, LOGO_NAME, isPng, sanitizeLogo } from '../lib/mermaid/logos.mjs'

const REPO = 'loryanstrant/MicrosoftCloudLogos'
const MANIFEST = path.join(LOGOS_DIR, 'sources.json')
// Logos are drawn at about 40px, so this stays sharp on high-density screens.
const PNG_SIZE = 96

// ---------------------------------------------------------------- PNG

const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }

function readChunks(data) {
  if (!isPng(data)) throw new Error('Not a PNG image.')
  const chunks = []
  for (let at = 8; at + 8 <= data.length;) {
    const len = data.readUInt32BE(at)
    const type = data.toString('latin1', at + 4, at + 8)
    if (type === 'IEND') break
    chunks.push({ type, body: data.subarray(at + 8, at + 8 + len) })
    at += 12 + len
  }
  return chunks
}

const paeth = (a, b, c) => {
  const p = a + b - c
  const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)]
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

// Decodes an 8-bit, non-interlaced PNG into RGBA bytes.
function decodePng(data) {
  const chunks = readChunks(data)
  const get = (type) => chunks.find((c) => c.type === type)?.body
  const head = get('IHDR')
  const [width, height] = [head.readUInt32BE(0), head.readUInt32BE(4)]
  const [depth, type, interlace] = [head[8], head[9], head[12]]
  if (depth !== 8 || interlace || !CHANNELS[type]) {
    throw new Error('Only 8-bit, non-interlaced PNG files are supported.')
  }
  const bpp = CHANNELS[type]
  const stride = width * bpp
  const raw = inflateSync(Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.body)))
  const px = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let i = 0; i < stride; i++) {
      const o = y * stride + i
      const a = i >= bpp ? px[o - bpp] : 0
      const b = y ? px[o - stride] : 0
      const c = y && i >= bpp ? px[o - stride - bpp] : 0
      const predict = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter]
      px[o] = (raw[y * (stride + 1) + 1 + i] + predict) & 255
    }
  }
  const palette = get('PLTE')
  const alpha = type === 3 ? get('tRNS') : null
  const rgba = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const s = i * bpp
    let v
    if (type === 6) v = [px[s], px[s + 1], px[s + 2], px[s + 3]]
    else if (type === 2) v = [px[s], px[s + 1], px[s + 2], 255]
    else if (type === 3) {
      const p = px[s] * 3
      v = [palette[p], palette[p + 1], palette[p + 2], alpha?.[px[s]] ?? 255]
    } else v = [px[s], px[s], px[s], type === 4 ? px[s + 1] : 255]
    rgba.set(v, i * 4)
  }
  return { width, height, rgba }
}

// Averages source pixels, weighting color by opacity to avoid dark fringes.
function shrink({ width, height, rgba }) {
  const scale = Math.min(1, PNG_SIZE / Math.max(width, height))
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  const out = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) {
    const [y0, y1] = [Math.floor((y * height) / h), Math.floor(((y + 1) * height) / h)]
    for (let x = 0; x < w; x++) {
      const [x0, x1] = [Math.floor((x * width) / w), Math.floor(((x + 1) * width) / w)]
      const sum = [0, 0, 0, 0]
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const o = (sy * width + sx) * 4
          const a = rgba[o + 3]
          for (let k = 0; k < 3; k++) sum[k] += rgba[o + k] * a
          sum[3] += a
        }
      }
      if (!sum[3]) continue
      const o = (y * w + x) * 4
      for (let k = 0; k < 3; k++) out[o + k] = Math.round(sum[k] / sum[3])
      out[o + 3] = Math.round(sum[3] / ((y1 - y0) * (x1 - x0)))
    }
  }
  return { width: w, height: h, rgba: out }
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length)
  out.writeUInt32BE(body.length, 0)
  out.write(type, 4, 'latin1')
  body.copy(out, 8)
  let c = 0xffffffff
  for (const byte of out.subarray(4, 8 + body.length)) c = CRC[(c ^ byte) & 255] ^ (c >>> 8)
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, 8 + body.length)
  return out
}

function encodePng({ width, height, rgba }) {
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, 6, 0, 0, 0], 8)
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 4
    for (let i = 0; i < stride; i++) {
      const o = y * stride + i
      const a = i >= 4 ? rgba[o - 4] : 0
      const b = y ? rgba[o - stride] : 0
      const c = y && i >= 4 ? rgba[o - stride - 4] : 0
      raw[y * (stride + 1) + 1 + i] = (rgba[o] - paeth(a, b, c)) & 255
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---------------------------------------------------------------- import

const args = process.argv.slice(2)
const force = args.includes('--force')
const fromAt = args.indexOf('--from')
const from = fromAt < 0 ? null : args[fromAt + 1]
const additions = args.filter(
  (a, i) => a !== '--force' && (fromAt < 0 || ![fromAt, fromAt + 1].includes(i))
)

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
const replaced = new Set()
for (const arg of additions) {
  const m = /^([^=]+)=(.+\.(?:svg|png))$/.exec(arg)
  if (!m) {
    console.error(
      `Cannot read "${arg}". Usage: node scripts/import-logos.mjs [name=path/in/repo.svg] [--from <clone>] [--force]`
    )
    process.exit(1)
  }
  manifest.logos[m[1]] = m[2]
  replaced.add(m[1])
}

async function load(source) {
  if (from) return readFileSync(path.join(from, source))
  const url = `https://raw.githubusercontent.com/${REPO}/${manifest.commit}/${source
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} for ${url}`)
  return Buffer.from(await res.arrayBuffer())
}

let imported = 0
let failed = 0
for (const [name, source] of Object.entries(manifest.logos)) {
  try {
    if (!LOGO_NAME.test(name)) throw new Error('Use lowercase words joined by hyphens.')
    if (Object.hasOwn(icons, name)) throw new Error('A line icon already has this name.')
    const ext = path.extname(source).slice(1)
    const file = path.join(LOGOS_DIR, `${name}.${ext}`)
    if (existsSync(file) && !force && !replaced.has(name)) continue
    const data = await load(source)
    if (ext === 'png') writeFileSync(file, encodePng(shrink(decodePng(data))))
    else writeFileSync(file, `${sanitizeLogo(data.toString('utf8'))}\n`)
    rmSync(path.join(LOGOS_DIR, `${name}.${ext === 'png' ? 'svg' : 'png'}`), { force: true })
    imported++
    console.log(`Imported ${name}`)
  } catch (error) {
    failed++
    console.error(`${name}: ${error.message}`)
  }
}

if (replaced.size && !failed) writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`${imported} imported, ${failed} failed.`)
if (failed) process.exitCode = 1
