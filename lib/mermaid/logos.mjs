// Full-color product logos for architecture diagrams. The files live in
// lib/mermaid/logos and come from scripts/import-logos.mjs.
//
// Each logo is embedded as a data URI in an <image> element. Browsers draw such
// an image in isolation: its gradient and clip path ids cannot clash with the
// page, and it cannot run scripts or load anything. The sanitizer below is a
// second guard and also keeps the vendored files safe to open on their own.

import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

// See theme.mjs for why this starts from process.cwd().
export const LOGOS_DIR = path.join(process.cwd(), 'lib', 'mermaid', 'logos')
export const LOGO_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

const MAX_BYTES = 64 * 1024

const words = (s) => new Set(s.split(/\s+/).filter(Boolean))

const TAGS = words(`
  svg g defs path rect circle ellipse line polyline polygon use
  linearGradient radialGradient stop clipPath mask
  filter feBlend feColorMatrix feComposite feFlood feGaussianBlur feMerge feMergeNode
  feMorphology feOffset
`)
// Dropped together with their content.
const DROPPED_TAGS = words('title desc metadata')

const ATTRS = words(`
  id viewBox width height preserveAspectRatio transform
  x y x1 y1 x2 y2 cx cy r rx ry fx fy fr d points
  fill fill-opacity fill-rule clip-rule clip-path clipPathUnits opacity color
  stroke stroke-width stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin
  stroke-miterlimit stroke-opacity
  offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod href
  mask maskUnits maskContentUnits mask-type isolation mix-blend-mode
  filter filterUnits primitiveUnits color-interpolation-filters
  in in2 result mode type values operator k1 k2 k3 k4 dx dy radius stdDeviation
  flood-color flood-opacity
`)
// Attributes that only name an element or a filter result.
const NAME_ATTRS = words('id in in2 result')
const DROPPED_ATTRS = words('xmlns version baseProfile xml:space enable-background overflow')

const SVG_NS = 'http://www.w3.org/2000/svg'
const TAG =
  /<(\/?)([a-zA-Z][\w:.-]*)((?:\s+[a-zA-Z_][\w:.-]*\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/y
const ATTR = /\s+([a-zA-Z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const LOCAL_REF = /^#[\w.-]+$/
const LOCAL_URL = /url\(\s*['"]?(#[\w.-]+)['"]?\s*\)/gi

const fail = (what) => {
  throw new Error(`Unsupported logo SVG: ${what}.`)
}

// ---------------------------------------------------------------- parsing

function parse(source) {
  const svg = source
    // Some upstream files contain zero-width characters.
    .replace(/[\u200B\uFEFF]/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*<\?xml[^>]*\?>/, '')
    .trim()
  const stack = []
  let root = null
  let at = 0
  while (at < svg.length) {
    const next = svg.indexOf('<', at)
    const end = next < 0 ? svg.length : next
    const text = svg.slice(at, end)
    const top = stack[stack.length - 1]
    if (text.trim()) {
      if (!top) fail('content outside the <svg> element')
      top.text += text
    }
    if (next < 0) break
    TAG.lastIndex = next
    const m = TAG.exec(svg)
    if (!m) fail(`unreadable markup near "${svg.slice(next, next + 40)}"`)
    const [whole, closing, tag, raw, selfClosing] = m
    at = next + whole.length
    if (closing) {
      if (stack.pop()?.tag !== tag) fail(`stray </${tag}>`)
      continue
    }
    const attrs = {}
    for (const [, k, a, b] of raw.matchAll(ATTR)) {
      if (Object.hasOwn(attrs, k)) fail(`repeated attribute "${k}"`)
      attrs[k] = a ?? b
    }
    const el = { tag, attrs, children: [], text: '' }
    if (top) top.children.push(el)
    else if (root || tag !== 'svg') fail('the file must hold a single <svg> element')
    else root = el
    if (!selfClosing) stack.push(el)
  }
  if (!root || stack.length) fail('incomplete <svg> element')
  return root
}

// ---------------------------------------------------------------- styles

function declarations(css) {
  const out = {}
  for (const part of css.split(';')) {
    if (!part.trim()) continue
    const i = part.indexOf(':')
    if (i < 0) fail(`style "${part.trim()}"`)
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim()
  }
  return out
}

// Reads `.a, .b { fill: red }` rules from <style> elements.
function classRules(el, rules = new Map()) {
  if (el.tag === 'style') {
    const rest = el.text.replace(/([^{}]+)\{([^{}]*)\}/g, (_, selectors, body) => {
      for (const s of selectors.split(',').map((v) => v.trim())) {
        if (!/^\.[\w-]+$/.test(s)) fail(`CSS selector "${s}"`)
        rules.set(s.slice(1), { ...rules.get(s.slice(1)), ...declarations(body) })
      }
      return ''
    })
    if (rest.trim()) fail('unreadable <style>')
  }
  for (const child of el.children) classRules(child, rules)
  return rules
}

// ---------------------------------------------------------------- output

function cleanValue(k, raw) {
  const v = raw.trim().replace(/\s+/g, ' ')
  if (k === 'href') {
    if (!LOCAL_REF.test(v)) fail(`external reference in "href"`)
    return v
  }
  const value = v.replace(LOCAL_URL, 'url($1)')
  const rest = NAME_ATTRS.has(k) ? '' : value.replace(/url\(#[\w.-]+\)/g, '')
  if (!/^[\w #%.,()+\-/]*$/.test(rest) || /url|image|src|expression|\//i.test(rest)) {
    fail(`value "${v.slice(0, 40)}" in "${k}"`)
  }
  if (NAME_ATTRS.has(k) && !/^[\w.-]*$/.test(value)) fail(`value "${v.slice(0, 40)}" in "${k}"`)
  return value
}

function cleanAttrs(el, rules) {
  const { class: cls = '', style = '', ...plain } = el.attrs
  const merged = { ...plain }
  for (const c of cls.split(/\s+/)) Object.assign(merged, rules.get(c))
  Object.assign(merged, declarations(style))
  const out = {}
  for (const [name, v] of Object.entries(merged)) {
    const k = name === 'xlink:href' ? 'href' : name
    if (DROPPED_ATTRS.has(k) || k.startsWith('data-') || k.startsWith('xmlns:')) continue
    if (!ATTRS.has(k)) fail(`attribute "${k}" on <${el.tag}>`)
    out[k] = cleanValue(k, v)
  }
  return out
}

// Gives every logo a viewBox and an intrinsic size, so that it scales evenly.
function frameRoot(attrs) {
  const { x: _x, y: _y, width, height, viewBox, ...rest } = attrs
  const box = (viewBox ?? `0 0 ${parseFloat(width)} ${parseFloat(height)}`)
    .split(/[ ,]+/)
    .map(Number)
  if (box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0) {
    fail('missing viewBox or size')
  }
  return { xmlns: SVG_NS, width: box[2], height: box[3], viewBox: box.join(' '), ...rest }
}

function write(el, rules, root = false) {
  if (DROPPED_TAGS.has(el.tag) || el.tag === 'style') return ''
  if (!TAGS.has(el.tag) || (el.tag === 'svg' && !root)) fail(`element <${el.tag}>`)
  if (el.text.trim()) fail(`text inside <${el.tag}>`)
  const clean = cleanAttrs(el, rules)
  const attrs = Object.entries(root ? frameRoot(clean) : clean)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join('')
  const body = el.children.map((c) => write(c, rules)).join('')
  return body ? `<${el.tag}${attrs}>${body}</${el.tag}>` : `<${el.tag}${attrs}/>`
}

// Rebuilds an SVG from drawing elements only. Throws on anything unexpected.
export function sanitizeLogo(source) {
  const root = parse(source)
  return write(root, classRules(root), true)
}

// ---------------------------------------------------------------- loading

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
export const isPng = (data) => data.subarray(0, 8).equals(PNG_SIGNATURE)

let files
function logoFiles() {
  files ??= new Map(
    readdirSync(LOGOS_DIR)
      .sort()
      .map((f) => /^(.+)\.(svg|png)$/.exec(f))
      .filter((m) => m && LOGO_NAME.test(m[1]))
      .map(([, name, ext]) => [name, ext])
  )
  return files
}

export const logoNames = () => [...logoFiles().keys()].sort()
export const hasLogo = (name) => logoFiles().has(name)

const cache = new Map()

// The logo as a data URI.
export function logoHref(name) {
  if (!cache.has(name)) {
    const ext = logoFiles().get(name)
    if (!ext) throw new Error(`Unknown logo "${name}".`)
    const file = path.join(LOGOS_DIR, `${name}.${ext}`)
    const data = readFileSync(file)
    if (data.length > MAX_BYTES) throw new Error(`${file} is larger than 64 KB.`)
    if (ext === 'png') {
      if (!isPng(data)) throw new Error(`${file} is not a PNG image.`)
      cache.set(name, `data:image/png;base64,${data.toString('base64')}`)
    } else {
      const svg = Buffer.from(sanitizeLogo(data.toString('utf8')))
      cache.set(name, `data:image/svg+xml;base64,${svg.toString('base64')}`)
    }
  }
  return cache.get(name)
}
