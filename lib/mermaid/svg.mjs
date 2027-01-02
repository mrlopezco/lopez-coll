// Rewrites Mermaid's SVG for the site: theme variables become the tokens in
// css/mermaid.css, and every class gets an `mm-` prefix so that it cannot clash
// with Tailwind utilities such as `.grid`.
//
// The result goes into the page as raw HTML, so this module accepts only the
// markup Mermaid's writer produces and fails on anything else.

import { DiagramError, isClass } from './classes.mjs'
import { icons } from './icons.mjs'
import { hasLogo, logoHref } from './logos.mjs'
import { CSS_FONT_FAMILY, EDGE_FONT_SIZE, colorTokens, geometry } from './theme.mjs'

// ---------------------------------------------------------------- parsing

const words = (s) => new Set(s.split(/\s+/).filter(Boolean))

// Drawing elements only: no links, images, animation, or scripts.
const TAGS = words('svg g path rect circle ellipse polygon polyline line text tspan title desc')
const ATTRS = words(`
  xmlns viewBox width height preserveAspectRatio class id role
  aria-roledescription aria-labelledby aria-describedby aria-label aria-hidden
  data-id data-ast data-mermaid-version data-color-id style transform pointer-events
  x y x1 y1 x2 y2 cx cy r rx ry dx dy d points
  fill fill-opacity fill-rule clip-rule opacity filter color
  stroke stroke-width stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin
  stroke-miterlimit stroke-opacity
  font-family font-size font-weight font-style
  text-anchor dominant-baseline text-decoration letter-spacing xml:space
`)
// Attributes that hold the author's text, which must stay as written.
const TEXT_ATTRS = words('class id data-id aria-label aria-description aria-roledescription')
const SVG_NS = 'http://www.w3.org/2000/svg'

const TAG = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[a-zA-Z][\w:-]*="[^"<>]*")*)\s*(\/?)>/y
const ATTR = /\s+([a-zA-Z][\w:-]*)="([^"]*)"/g

const unexpected = (what) => new Error(`Unexpected SVG from Mermaid: ${what}.`)

const ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'", amp: '&' }
const unescape = (s) => s.replace(/&(lt|gt|quot|apos|#39|#x27|amp);/g, (_, e) => ENTITIES[e])

const escape = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

function readAttrs(tag, raw, root) {
  const attrs = {}
  for (const [, k, v] of raw.matchAll(ATTR)) {
    if (!ATTRS.has(k) || Object.hasOwn(attrs, k)) throw unexpected(`attribute "${k}" on <${tag}>`)
    if ((k === 'style' || k === 'xmlns') && !root) throw unexpected(`attribute "${k}" on <${tag}>`)
    if (k === 'xmlns' && v !== SVG_NS) throw unexpected(`namespace "${v}"`)
    if (!TEXT_ATTRS.has(k) && k !== 'style' && /url\s*\(/i.test(v)) {
      throw unexpected(`a URL in "${k}" on <${tag}>`)
    }
    attrs[k] = v
  }
  return attrs
}

// Splits the SVG into tokens: { text } or { tag, attrs, kind: 'open' | 'close' | 'leaf' }.
function tokenize(svg) {
  const tokens = []
  const open = []
  let at = 0
  while (at < svg.length) {
    const next = svg.indexOf('<', at)
    const end = next < 0 ? svg.length : next
    if (end > at) {
      if (!open.length) throw unexpected('content outside the <svg> element')
      tokens.push({ text: svg.slice(at, end) })
      at = end
      continue
    }
    TAG.lastIndex = at
    const m = TAG.exec(svg)
    if (!m) throw unexpected(`unreadable markup near "${svg.slice(at, at + 40)}"`)
    const [whole, closing, tag, raw, selfClosing] = m
    at += whole.length
    if (tag === 'a') {
      throw new DiagramError('Links inside labels are not supported in blog diagrams.')
    }
    if (!TAGS.has(tag)) throw unexpected(`element <${tag}>`)
    const root = !open.length
    if (root && (tokens.length || tag !== 'svg' || closing)) {
      throw unexpected('the output must be a single <svg> element')
    }
    if (!root && !closing && tag === 'svg') throw unexpected('nested <svg> element')
    if (closing) {
      if (raw || selfClosing || open.pop() !== tag) throw unexpected(`stray </${tag}>`)
      tokens.push({ tag, kind: 'close' })
    } else {
      if (!selfClosing) open.push(tag)
      tokens.push({ tag, kind: selfClosing ? 'leaf' : 'open', attrs: readAttrs(tag, raw, root) })
    }
  }
  if (!tokens.length || open.length) throw unexpected('incomplete <svg> element')
  return tokens
}

// ---------------------------------------------------------------- theme

const classAttr = (list) => {
  if (!list?.length) return []
  return [`mm-c-${list[0]}`, ...(list.includes('custom') ? ['mm-dashed'] : [])]
}

const MAX_ALIAS_DEPTH = 8

// Returns a function that replaces Mermaid's `var(--_x)` aliases in an escaped
// attribute value.
function readAliases(style) {
  const aliases = new Map()
  for (const decl of (style ?? '').split(';')) {
    const m = /^(--_[\w-]+):(.*)$/.exec(decl)
    if (!m) continue
    const v = /^var\(--mermaid-(\w+),(.*)\)$/.exec(m[2])
    if (!v) {
      aliases.set(m[1], escape(m[2]))
      continue
    }
    const [, name, fallback] = v
    if (name === 'fontFamily') aliases.set(m[1], CSS_FONT_FAMILY)
    else if (Object.hasOwn(colorTokens, name)) aliases.set(m[1], `var(--mm-${colorTokens[name]})`)
    else aliases.set(m[1], escape(fallback))
  }
  const resolve = (value, depth = 0) =>
    depth > MAX_ALIAS_DEPTH
      ? value
      : value.replace(/var\((--_[\w-]+)\)/g, (all, a) =>
          aliases.has(a) ? resolve(aliases.get(a), depth + 1) : all
        )
  return resolve
}

// ---------------------------------------------------------------- geometry

const num = (v) => Math.round(v * 100) / 100

const serialize = (tag, attrs, close = true) =>
  `<${tag}${Object.entries(attrs)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join('')}${close ? '/>' : '>'}`

function boundsOfPath(d) {
  const n = (d.match(/-?[\d.]+/g) ?? []).map(Number)
  if (n.length < 6) return null
  const xs = n.filter((_, i) => i % 2 === 0)
  const ys = n.filter((_, i) => i % 2 === 1)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: num(Math.max(...xs) - x), height: num(Math.max(...ys) - y) }
}

const rectOf = (a) => ['x', 'y', 'width', 'height'].map((k) => Number(a[k]))

// A rectangle path with its own radius per corner: top-left, top-right, bottom-right, bottom-left.
function cornerPath([x, y, w, h], [tl, tr, br, bl]) {
  const arc = (r, dx, dy) => (r ? `a${r},${r} 0 0 1 ${dx},${dy}` : '')
  return (
    `M${num(x + tl)},${num(y)}h${num(w - tl - tr)}${arc(tr, tr, tr)}` +
    `v${num(h - tr - br)}${arc(br, -br, br)}h${num(bl + br - w)}${arc(bl, -bl, -bl)}` +
    `v${num(tl + bl - h)}${arc(tl, tl, -tl)}Z`
  )
}

function toPath(el, d) {
  el.outTag = 'path'
  for (const k of ['x', 'y', 'width', 'height', 'rx', 'ry']) delete el.attrs[k]
  el.attrs.d = d
}

const outline = ({ x, y, width, height, rx }, stroke) =>
  serialize('rect', { class: 'mm-outline', x, y, width, height, rx, fill: 'none', stroke })

// ---------------------------------------------------------------- flowchart and swimlane

const SHAPE_CLASS = new Map([
  ['diam', 'mm-decision'],
  ['circle', 'mm-start'],
  ['sm-circ', 'mm-start'],
  ['dbl-circ', 'mm-end'],
  ['fr-circ', 'mm-end'],
])

// Rounds only the outer corners of the block of lanes.
function laneCorners(tokens) {
  const read = (cls) =>
    tokens
      .filter((t) => t.tag === 'rect' && t.kind === 'leaf' && t.attrs.class === cls)
      .map((t) => rectOf(t.attrs))
  const bodies = read('swimlane-body')
  const titles = read('swimlane-title')
  if (!bodies.length || bodies.length !== titles.length) return null
  const all = [...bodies, ...titles]
  const left = Math.min(...all.map((r) => r[0]))
  const top = Math.min(...all.map((r) => r[1]))
  const right = Math.max(...all.map((r) => r[0] + r[2]))
  const bottom = Math.max(...all.map((r) => r[1] + r[3]))
  const near = (a, b) => Math.abs(a - b) < 1
  const r = (on) => (on ? geometry.groupRadius : 0)
  return ([x, y, w, h]) => {
    const [l, t, rt, b] = [near(x, left), near(y, top), near(x + w, right), near(y + h, bottom)]
    return [r(l && t), r(rt && t), r(rt && b), r(l && b)]
  }
}

function flowStyler({ info, tokens }) {
  const corners = info.type === 'swimlane' ? laneCorners(tokens) : null
  let lane = 0
  return (el) => {
    const { tag, attrs, has, id, frame, parent, names } = el
    if (has('node')) {
      const shape = info.shapes?.get(id)
      if (SHAPE_CLASS.has(shape)) names.push(SHAPE_CLASS.get(shape))
      frame.shape = shape
      frame.count = 0
    }
    if (has('swimlane')) names.push(lane++ % 2 ? 'mm-lane-odd' : 'mm-lane-even')
    if (has('cluster') && !has('node')) frame.group = true
    if (tag === 'rect' && parent?.group) attrs.rx = geometry.groupRadius
    if (corners && tag === 'rect' && (has('swimlane-body') || has('swimlane-title'))) {
      const box = rectOf(attrs)
      toPath(el, cornerPath(box, corners(box)))
    }
    if (tag === 'rect' && parent?.shape && parent.shape !== 'stadium') {
      attrs.rx = attrs.rx ?? geometry.cornerRadius
    }
    // End events draw one thick ring.
    if (tag === 'circle' && (parent?.shape === 'dbl-circ' || parent?.shape === 'fr-circ')) {
      if (parent.count++ > 0) el.drop = true
    }
  }
}

// ---------------------------------------------------------------- ER

function erStyler({ inside }) {
  return (el) => {
    const { tag, attrs, has, frame, parent, inParent, names } = el
    if (tag === 'text' && inParent('edgeLabel')) attrs['font-size'] = EDGE_FONT_SIZE
    if (has('cluster')) frame.group = true
    if (tag === 'rect' && parent?.group) attrs.rx = geometry.groupRadius
    if (has('outer-path')) {
      attrs.rx = geometry.cornerRadius
      if (parent) parent.outer = { ...attrs }
    }
    const node = inside('node')
    if (parent?.classes.some((c) => c.startsWith('row-rect'))) {
      if (tag === 'text') attrs['font-size'] = geometry.er.fontSize
      if (tag === 'rect' && node?.outer) {
        const [, oy, , oh] = rectOf(node.outer)
        const box = rectOf(attrs)
        if (Math.abs(box[1] + box[3] - (oy + oh)) < 0.5) {
          const r = Math.min(geometry.cornerRadius, box[3])
          toPath(el, cornerPath(box, [0, 0, r, r]))
        }
      }
    }
    if (has('divider') && node?.outer && attrs.d !== undefined) {
      // Keep the horizontal rules only. The first one separates the header.
      const rules = attrs.d
        .replace(/^[^Z]*Z;?/, '')
        .split(/(?=M)/)
        .filter((seg) => {
          const n = seg.match(/-?[\d.]+/g)
          return n && n[1] === n[3]
        })
      el.after = serialize('path', { ...attrs, class: 'mm-divider', d: rules.slice(1).join('') })
      names.push('mm-head-rule')
      attrs.d = rules[0] ?? ''
      node.after = outline(node.outer, 'var(--mm-stroke)')
    }
  }
}

// ---------------------------------------------------------------- state

function stateStyler() {
  return (el) => {
    const { tag, attrs, has, frame, parent, inParent, names } = el
    if (tag === 'text' && inParent('edgeLabel')) attrs['font-size'] = EDGE_FONT_SIZE
    if (has('statediagram-cluster')) frame.composite = true
    if (tag === 'rect' && inParent('node') && attrs.rx) attrs.rx = geometry.cornerRadius
    if (tag === 'path' && inParent('statediagram-state')) names.push('mm-choice')
    if (has('state-end')) attrs.r = 8
    if (has('end-state-inner')) attrs.r = 4
    if (parent?.composite && has('outer')) parent.outer = { ...attrs }
    if (parent?.composite && has('inner') && parent.outer) {
      const [x, y, w, h] = rectOf(attrs)
      const r = geometry.cornerRadius
      delete attrs.stroke
      delete attrs['stroke-width']
      toPath(el, cornerPath([x, y, w, h], [0, 0, r, r]))
      el.after = serialize('path', {
        class: 'mm-composite-rule',
        d: `M${x},${y}h${w}`,
        stroke: 'var(--mm-group-stroke)',
      })
      parent.after = outline(parent.outer, 'var(--mm-group-stroke)')
    }
  }
}

// ---------------------------------------------------------------- sequence

// Extra room above box titles.
const BOX_LIFT = 12

// How much taller transformSvg() makes this SVG.
export const addedHeight = (svg, type) =>
  type === 'sequence' && svg.includes('<g class="box"') ? BOX_LIFT : 0

// Shrinks the stick figure around its head so that its legs clear the label below it.
function shrinkFigure(tokens, from) {
  for (let i = from + 1; i < tokens.length && tokens[i].kind !== 'close'; i++) {
    const t = tokens[i]
    if (t.tag !== 'circle') continue
    const cx = Number(t.attrs.cx)
    const cy = Number(t.attrs.cy)
    return `translate(${cx},${num(cy - 17)}) scale(0.8) translate(${-cx},${num(15 - cy)})`
  }
  return undefined
}

function sequenceStyler({ info, tokens, lift }) {
  const owners = new Map([...(info.activations ?? [])].map(([k, v]) => [k, [...v]]))
  return (el) => {
    const { tag, attrs, classes, has, id, inParent, names } = el
    if (has('box')) el.extra = classAttr(info.boxes?.get(id))
    if (inParent('box') && tag === 'rect') {
      attrs.y = num(Number(attrs.y) - BOX_LIFT)
      attrs.height = num(Number(attrs.height) + BOX_LIFT)
    }
    if (inParent('box') && tag === 'text') attrs.transform = 'translate(0,-7)'
    if (has('sequenceTitle')) attrs.transform = `translate(0,${-lift})`
    if (has('participant')) el.extra = classAttr(info.participants?.get(id))
    if (has('rect')) {
      attrs.rx = geometry.groupRadius
      if (inParent('rects')) {
        el.extra = classAttr(info.rects?.get(id))
        names.push('mm-highlight')
        attrs.rx = geometry.cornerRadius
      }
    }
    if (has('note')) attrs.rx = 6
    if (tag === 'rect' && classes.some((c) => c.startsWith('activation'))) {
      attrs.rx = 3
      const owner = owners.has(id) ? owners.get(id).shift() : id
      el.extra = classAttr(info.participants?.get(owner))
    }
    if (tag === 'g' && inParent('actor-man')) {
      const transform = shrinkFigure(tokens, el.index)
      if (transform) attrs.transform = transform
    }
    if (tag === 'text' && has('actor-man') && inParent('actor-top')) {
      attrs.transform = 'translate(0,4)'
    }
    if (tag === 'rect' && has('actor')) attrs.rx = attrs.ry = geometry.cornerRadius
  }
}

// ---------------------------------------------------------------- timeline

const TIMELINE_SLOTS = ['automated', 'opensource', 'human', 'erp', 'interface', 'mixed']

function timelineStyler() {
  return (el) => {
    const { tag, attrs, has, id, parent, inParent, names } = el
    if (has('timeline-node')) {
      const slot = Number(/section-(-?\d+)/.exec(attrs.class)?.[1] ?? -1) + 1
      names.push(
        inParent('taskWrapper') ? 'mm-period' : inParent('eventWrapper') ? 'mm-event' : 'mm-phase'
      )
      el.extra = [`mm-c-${TIMELINE_SLOTS[slot % TIMELINE_SLOTS.length]}`]
    }
    if (has('node-bkg') && attrs.d !== undefined) {
      const box = boundsOfPath(attrs.d)
      if (box) {
        el.outTag = 'rect'
        delete attrs.d
        Object.assign(attrs, box, {
          rx: geometry.cornerRadius,
          fill: 'var(--mm-fill)',
          stroke: 'var(--mm-stroke)',
        })
      }
    }
    if (tag === 'text' && inParent('timeline-node')) attrs.fill = 'var(--mm-text)'
    if (has('lineWrapper') && id === undefined) names.push('mm-axis')
    if (has('arrowhead') && parent?.id !== undefined) el.drop = true
    if (has('timeline-title')) attrs['font-size'] = geometry.timeline.titleSize
  }
}

// ---------------------------------------------------------------- gantt

function ganttStyler() {
  return (el) => {
    const { tag, attrs, has, inParent } = el
    if (has('section') || has('tick')) delete attrs.opacity
    if (tag === 'text' && inParent('tick')) attrs['font-size'] = geometry.gantt.tickSize
    if (has('vertText')) attrs['font-size'] = geometry.gantt.vertSize
    if (has('vert') && !has('milestone')) {
      const [x, y, , h] = rectOf(attrs)
      delete attrs['stroke-width']
      toPath(el, `M${x},${y}v${h}`)
    }
    if (has('milestoneText')) delete attrs['font-style']
  }
}

// Mermaid paints gantt row bands over the grid. Move the bands to the back.
function bandsToBack(out) {
  const bands = /<g>(?:<rect class="mm-section [^>]*\/>)+<\/g>/.exec(out)?.[0]
  return bands ? out.replace(bands, '').replace(/^<svg[^>]*>/, (root) => root + bands) : out
}

// ---------------------------------------------------------------- block

function blockStyler({ tokens, inside }) {
  return (el) => {
    const { tag, attrs, has, frame, inParent, names, index } = el
    if (tag === 'text' && inParent('edgeLabel')) attrs['font-size'] = EDGE_FONT_SIZE
    if (has('node')) {
      frame.group = tokens[index + 1]?.attrs?.class?.includes('composite')
      if (frame.group) {
        el.names = ['mm-cluster']
      } else el.names = names.filter((n) => n !== 'mm-default')
    }
    if (tag === 'rect' && has('composite')) {
      attrs.rx = geometry.groupRadius
      attrs.fill = 'var(--mm-group)'
      attrs.stroke = 'var(--mm-group-stroke)'
      attrs['stroke-width'] = 1
      delete attrs['fill-opacity']
      delete attrs['stroke-opacity']
    } else if (tag === 'rect' && inParent('node') && !(Number(attrs.rx) > 8)) {
      attrs.rx = geometry.cornerRadius
    }
    if (tag === 'text' && inside('node')?.group) attrs.fill = 'var(--mm-group-text)'
  }
}

// Mermaid draws block arrows on top of everything. Move them between the groups
// and the blocks, so an arrow never covers a label.
function edgesBehindBlocks(out) {
  const first = out.search(/<path class="mm-edge-thickness/)
  if (first < 0) return out
  const label = out.indexOf('<g class="mm-edgeLabel"', first)
  const end = label < 0 ? out.lastIndexOf('</g></svg>') : label
  const edges = out.slice(first, end)
  const rest = out.slice(0, first) + out.slice(end)
  const groups =
    rest.match(
      /<g class="mm-cluster[^"]*"[^>]*>(?:<rect[^>]*\/>)(?:<g class="mm-label"[^>]*>.*?<\/g>)?<\/g>/g
    ) ?? []
  let body = rest
  for (const g of groups) body = body.replace(g, '')
  return body.replace('<g class="mm-block">', (root) => root + groups.join('') + edges)
}

// ---------------------------------------------------------------- architecture

const ICON_ART = 80

// An icon from icons.mjs, centered in a square of `size`.
function glyph(name, size, share, x = 0, y = 0) {
  const side = size * share
  const inset = (size - side) / 2
  return serialize('path', {
    class: 'mm-glyph',
    d: icons[name],
    transform: `translate(${num(x + inset)},${num(y + inset)}) scale(${Math.round((side / 24) * 1000) / 1000})`,
    fill: 'none',
    stroke: 'var(--mm-text)',
    'stroke-width': 1.6,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  })
}

// A product logo from logos.mjs, centered in a square of `size`. The <image>
// is built here only; Mermaid's own output still may not contain one.
function logo(name, size, group, x, y) {
  const g = geometry.architecture
  const square = (share) => {
    const side = size * share
    const inset = (size - side) / 2
    return { x: num(x + inset), y: num(y + inset), width: num(side), height: num(side) }
  }
  const plate = serialize('rect', {
    class: 'mm-logo-plate',
    ...square(group ? g.groupLogoPlate : g.logoPlate),
    rx: group ? 4.5 : num(size / 8),
    fill: 'var(--mm-logo-plate)',
    stroke: 'none',
  })
  const image = serialize('image', {
    class: 'mm-logo',
    ...square(group ? g.groupLogo : g.logo),
    href: logoHref(name),
    preserveAspectRatio: 'xMidYMid meet',
  })
  // The wrapper keeps the dashed-border rules for direct children off the plate.
  return `<g aria-hidden="true">${plate}${image}</g>`
}

function tile(name, size, transform) {
  const group = Boolean(transform)
  const [x, y] = group
    ? (/translate\(([-\d.]+)[, ]+([-\d.]+)/.exec(transform) ?? [0, 0, 0]).slice(1).map(Number)
    : [0, 0]
  const { glyph: share, groupGlyph, groupIcon } = geometry.architecture
  const side = group ? groupIcon : size
  const art = hasLogo(name)
    ? logo(name, side, group, x, y)
    : glyph(name, side, group ? groupGlyph : share, x, y)
  return (
    serialize('rect', {
      class: 'mm-tile',
      x: num(x),
      y: num(y),
      width: side,
      height: side,
      rx: group ? 6 : geometry.groupRadius,
      fill: 'var(--mm-fill)',
      stroke: 'var(--mm-stroke)',
      'stroke-width': 1.5,
    }) + art
  )
}

// Rounds the corners of an orthogonal "M x,y L x,y ..." path.
function roundCorners(d, r = geometry.edgeRadius) {
  const pts = [...d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((m) => [+m[1], +m[2]])
  if (pts.length < 3) return d
  const toward = ([x, y], [tx, ty], dist) => {
    const len = Math.hypot(tx - x, ty - y) || 1
    const t = Math.min(dist, len / 2) / len
    return `${num(x + (tx - x) * t)},${num(y + (ty - y) * t)}`
  }
  let out = `M${pts[0]}`
  for (let i = 1; i < pts.length - 1; i++) {
    out += `L${toward(pts[i], pts[i - 1], r)}Q${pts[i]} ${toward(pts[i], pts[i + 1], r)}`
  }
  return `${out}L${pts[pts.length - 1]}`
}

function edgeTag({ x, y, width, height, label }) {
  const top = y - label.height / 2 + label.baseline
  const lines = label.lines
    .map((line, i) => {
      const text = escape(line.map((run) => run.text).join(''))
      return `<tspan x="${num(x)}" y="${num(top + i * label.lineHeight)}">${text}</tspan>`
    })
    .join('')
  const rect = serialize('rect', {
    x: num(x - width / 2),
    y: num(y - height / 2),
    width: num(width),
    height: num(height),
    rx: 6,
    fill: 'var(--mm-label)',
  })
  return `<g class="mm-edgeLabel">${rect}<text text-anchor="middle" font-size="${EDGE_FONT_SIZE}" fill="var(--mm-label-text)">${lines}</text></g>`
}

function architectureStyler({ info, inside }) {
  return (el) => {
    const { tag, attrs, has, id, frame, parent, inParent, names } = el
    if (has('architecture-service')) el.extra = classAttr(info.classes?.get(id))
    if (inParent('architecture-service') && has('architecture-service-label')) {
      names.push('mm-service-label')
    }
    if (has('edge')) {
      if (attrs.d) attrs.d = roundCorners(attrs.d)
      const tagInfo = info.tags?.get(id)
      if (tagInfo) parent.after = edgeTag(tagInfo)
    }
    if (tag === 'g' && !attrs.class && info.icons?.has(parent?.id)) {
      const group = inParent('architecture-group')
      if (group || inParent('architecture-service')) {
        const art = tile(
          info.icons.get(parent.id),
          info.iconSize ?? ICON_ART,
          group ? attrs.transform : null
        )
        if (group) parent.after = art
        else parent.after += art
        el.drop = true
        return
      }
    }
    if (has('architecture-group')) {
      names.push('mm-cluster')
      el.extra = classAttr(info.classes?.get(id))
    }
    if (has('architecture-junction')) el.drop = true
    if (has('edge')) attrs['stroke-width'] = 1.5

    if (tag === 'rect' && has('node-bkg')) {
      Object.assign(attrs, {
        rx: geometry.groupRadius,
        fill: 'var(--mm-group)',
        stroke: 'var(--mm-group-stroke)',
        'stroke-width': 1,
      })
      delete attrs['stroke-dasharray']
    }
    if (tag === 'path' && has('node-bkg') && inParent('architecture-service')) {
      const size = info.iconSize ?? ICON_ART
      el.outTag = 'rect'
      delete attrs.d
      delete attrs['stroke-dasharray']
      Object.assign(attrs, {
        width: size,
        height: size,
        rx: geometry.groupRadius,
        fill: 'var(--mm-fill)',
        stroke: 'var(--mm-stroke)',
        'stroke-width': 1.5,
      })
    }
    if (has('node-icon-text')) attrs.fill = 'var(--mm-text)'
    if (tag === 'g' && !attrs.class && parent?.icon) frame.icon = parent.icon
    if (tag === 'text' && inside('architecture-group')) attrs.fill = 'var(--mm-group-text)'

    if (
      tag === 'g' &&
      !attrs.class &&
      (inParent('architecture-service') || inParent('architecture-group'))
    ) {
      frame.icon = Number(/scale\(([\d.]+)/.exec(attrs.transform ?? '')?.[1] ?? 1)
      names.push('mm-icon')
      return
    }
    if (!parent?.icon || tag === 'g') return
    if (tag === 'rect' && Number(attrs.width) === ICON_ART) {
      Object.assign(attrs, {
        rx: num((inside('architecture-group') ? 6 : geometry.groupRadius) / parent.icon),
        fill: 'var(--mm-fill)',
        stroke: 'var(--mm-stroke)',
        'stroke-width': num(1.5 / parent.icon),
      })
      names.push('mm-tile')
      return
    }
    if (attrs.fill && attrs.fill !== 'none') attrs.fill = 'var(--mm-text)'
    if (attrs.stroke && attrs.stroke !== 'none') attrs.stroke = 'var(--mm-text)'
  }
}

// Mermaid draws architecture groups last. Move them behind the rest so they can
// take a fill.
function groupsToBack(out) {
  const at = out.indexOf('<g class="mm-architecture-groups"')
  if (at < 0) return out
  const end = out.lastIndexOf('</svg>')
  const groups = out.slice(at, end)
  const rest = out.slice(0, at) + out.slice(end)
  return rest.replace(/^<svg[^>]*>/, (root) => root + groups)
}

// ---------------------------------------------------------------- C4

function c4Styler({ info }) {
  return (el) => {
    const { tag, attrs, has, id, inParent, names } = el
    if (has('c4-boundary')) {
      names.push('mm-cluster')
      el.extra = classAttr(info.classes?.get(id))
    }
    if (has('c4-shape') && !el.extra.length) {
      const fallback = has('c4-external')
        ? 'external'
        : has('c4-person')
          ? 'human'
          : /_db|_queue/.test(attrs.class)
            ? 'storage'
            : 'standard'
      el.extra = classAttr([fallback])
    }
    if (inParent('c4-boundary') && tag === 'rect') {
      Object.assign(attrs, {
        rx: geometry.groupRadius,
        fill: 'var(--mm-group)',
        stroke: 'var(--mm-group-stroke)',
        'stroke-width': 1,
      })
      delete attrs['stroke-dasharray']
    }
    if (inParent('c4-shape') && tag !== 'g') {
      attrs.stroke = 'var(--mm-stroke)'
      attrs['stroke-width'] = 1.5
      if (attrs.fill !== 'none') attrs.fill = 'var(--mm-fill)'
      if (tag === 'rect') attrs.rx = geometry.cornerRadius
    }
    if (has('c4-rel')) attrs['stroke-width'] = 1.5
    if (has('marker')) attrs.fill = 'var(--mm-line)'
  }
}

// ---------------------------------------------------------------- transform

const stylers = {
  flowchart: flowStyler,
  swimlane: flowStyler,
  er: erStyler,
  state: stateStyler,
  sequence: sequenceStyler,
  timeline: timelineStyler,
  gantt: ganttStyler,
  block: blockStyler,
  architecture: architectureStyler,
  c4: c4Styler,
}

// The text of the <title> or <desc> that the root points to, ready for an attribute.
function referencedText(tokens, tag, ref) {
  if (!ref) return ''
  const i = tokens.findIndex((t) => t.tag === tag && t.attrs?.id === ref)
  return i < 0 ? '' : (tokens[i + 1].text ?? '').replace(/"/g, '&quot;')
}

function styleRoot(attrs, tokens, info, lift) {
  const title = referencedText(tokens, 'title', attrs['aria-labelledby'])
  const desc =
    referencedText(tokens, 'desc', attrs['aria-describedby']) ||
    (info.description ? escape(info.description) : '')
  for (const k of ['style', 'data-mermaid-version', 'width', 'height']) delete attrs[k]
  delete attrs['aria-labelledby']
  delete attrs['aria-describedby']
  attrs.class = `mm-svg mm-${info.type}`
  if (lift) {
    const [x, y, w, h] = (attrs.viewBox ?? '').split(' ').map(Number)
    attrs.viewBox = `${x} ${num(y - lift)} ${w} ${num(h + lift)}`
  }
  // The accessible name moves to aria attributes, which avoids a hover tooltip.
  const label = title || (info.title ? escape(info.title) : '')
  attrs['aria-label'] = label || desc || 'Diagram'
  if (label && desc) attrs['aria-description'] = desc
}

// `info`: { type, title, description, iconSize, shapes, classes, boxes, rects, participants, activations }
export function transformSvg(svg, info) {
  const { type } = info
  const tokens = tokenize(svg)
  const resolve = readAliases(unescape(tokens[0].attrs.style ?? ''))
  const lift = addedHeight(svg, type)
  const stack = []
  const inside = (cls) => {
    for (let i = stack.length - 1; i >= 0; i--) if (stack[i].classes.includes(cls)) return stack[i]
    return null
  }
  const style = stylers[type]({ info, tokens, lift, inside })
  let out = ''
  let skipDepth = 0

  for (const [index, token] of tokens.entries()) {
    if (skipDepth) {
      if (token.kind === 'open') skipDepth++
      if (token.kind === 'close') skipDepth--
      continue
    }
    if (token.text !== undefined) {
      out += token.text
      continue
    }
    const { tag, attrs, kind } = token
    if (kind === 'close') {
      const frame = stack.pop()
      out += `${frame.after}</${frame.tag}>${frame.next}`
      continue
    }
    const skip = () => {
      if (kind === 'open') skipDepth = 1
    }
    if (tag === 'title' || tag === 'desc') {
      skip()
      continue
    }

    if (tag === 'svg') styleRoot(attrs, tokens, info, lift)
    else {
      delete attrs['data-ast']
      delete attrs['data-color-id']
    }
    for (const k of Object.keys(attrs)) {
      if (!TEXT_ATTRS.has(k) && attrs[k].includes('var(--_')) attrs[k] = resolve(attrs[k])
    }
    if (tag === 'svg') {
      out += serialize(tag, attrs, kind === 'leaf')
      if (kind === 'open') stack.push({ tag, classes: [], after: '', next: '' })
      continue
    }

    const classes = attrs.class ? attrs.class.split(/\s+/).filter(Boolean) : []
    const has = (c) => classes.includes(c)
    const id = attrs['data-id'] !== undefined ? unescape(attrs['data-id']) : undefined
    const semantic = classes.filter(isClass)
    // Mermaid drops a group's classes when `@{ }` placement follows them, so
    // the validated model is the source of truth.
    const holder = tag === 'g' && (has('node') || has('cluster') || has('statediagram-cluster'))
    const ordered = (holder && info.classes?.get(id)) || [
      ...semantic.filter((c) => c !== 'custom'),
      ...semantic.filter((c) => c === 'custom'),
    ]
    const parent = stack[stack.length - 1]
    const el = {
      tag,
      attrs,
      classes,
      has,
      id,
      index,
      parent,
      inParent: (c) => Boolean(parent?.classes.includes(c)),
      frame: { tag, classes, id, after: '', next: '' },
      names: classes.filter((c) => !isClass(c)).map((c) => `mm-${c}`),
      extra: classAttr(ordered),
      outTag: tag,
      after: '',
      drop: false,
    }
    style(el)
    if (el.drop) {
      skip()
      continue
    }

    const all = [...el.names, ...el.extra]
    if (all.length) attrs.class = all.join(' ')
    else delete attrs.class
    if (kind === 'leaf') {
      out += serialize(el.outTag, attrs) + el.after
    } else {
      out += serialize(el.outTag, attrs, false)
      stack.push(Object.assign(el.frame, { tag: el.outTag, next: el.after }))
    }
  }

  if (type === 'architecture') return groupsToBack(out)
  if (type === 'block') return edgesBehindBlocks(out)
  return type === 'gantt' ? bandsToBack(out) : out
}
