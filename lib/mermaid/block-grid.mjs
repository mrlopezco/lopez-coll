// Lays out block diagrams again with the house spacing. Mermaid gives every row
// the same height, ties the padding inside blocks to the gaps between them, and
// draws arrows from center to center. This keeps Mermaid's grid of rows, columns,
// and spans, but sizes each row on its own and draws straight arrows.

import { geometry } from './theme.mjs'

const MARGIN = 4

const isGroup = (n) => n.b.shape === 'composite'
const isSpace = (n) => n.b.shape === 'space'
const fills = (n) => n.b.outline?.kind === 'rect' || n.b.outline?.kind === 'cylinder'
const capOf = (w) => Math.min(12, Math.max(6, w / 14))

function buildTree(layout) {
  const root = { b: { columns: layout.columns, shape: 'composite' }, kids: [] }
  const nodes = layout.blocks.map((b) => ({ b, kids: [] }))
  for (const n of nodes) (n.b.parent === undefined ? root : nodes[n.b.parent]).kids.push(n)

  const arrange = (g) => {
    const total = g.kids.reduce((sum, k) => sum + k.b.span, 0)
    const columns = g.b.columns > 0 ? Math.min(g.b.columns, total) : total
    g.columns = Math.max(1, columns)
    g.rows = []
    let col = 0
    let row = []
    for (const k of g.kids) {
      if (col >= g.columns) {
        g.rows.push(row)
        row = []
        col = 0
      }
      k.col = col
      k.span = Math.min(k.b.span, g.columns - col)
      k.row = g.rows.length
      row.push(k)
      col += k.span
      if (isGroup(k)) arrange(k)
    }
    if (row.length) g.rows.push(row)
  }
  arrange(root)
  return { root, nodes }
}

function leafSize(n) {
  const { box, block } = geometry
  const { b } = n
  if (isSpace(n)) return { w: 0, h: 0 }
  if (!fills(n)) return { w: b.box.width, h: b.box.height }
  const lw = b.label?.width ?? 0
  const lh = b.label?.height ?? 0
  const extraX = b.shape === 'stadium' ? 20 : b.shape === 'fr-rect' ? 16 : 0
  const extraY = b.shape === 'cyl' ? block.capRoom : 0
  return {
    w: Math.max(box.minWidth, lw + 2 * box.padX + extraX),
    h: Math.max(box.minHeight, lh + 2 * box.padY + extraY),
  }
}

const spanWidth = (unit, span, gap) => unit * span + gap * (span - 1)

// Finds the narrowest column width and each row's height, bottom up.
function measure(g, gaps) {
  const { group, block } = geometry
  const root = g.isRoot
  const gapX = root ? gaps.column : block.innerColumnGap
  const gapY = root ? gaps.row : block.innerRowGap
  const pad = root ? 0 : group.padding
  const title = root ? null : g.b.label
  const head = root ? 0 : title ? block.titleTop + title.height + block.titleGap : pad

  for (const k of g.kids) Object.assign(k, isGroup(k) ? measure(k, gaps) : leafSize(k))

  let unit = 0
  for (const k of g.kids) unit = Math.max(unit, (k.w - gapX * (k.span - 1)) / k.span)
  const rowHeights = g.rows.map((row) => Math.max(0, ...row.map((k) => k.h)))
  const contentH = rowHeights.reduce((sum, h) => sum + h, 0) + gapY * Math.max(0, g.rows.length - 1)
  const contentW = spanWidth(unit, g.columns, gapX)
  Object.assign(g, { gapX, gapY, pad, head, rowHeights, contentH })
  return {
    w: Math.max(contentW, title?.width ?? 0) + 2 * pad,
    h: head + contentH + pad,
  }
}

function place(g, x, y, w, h) {
  Object.assign(g, { x, y, width: w, height: h })
  const inner = w - 2 * g.pad
  const unit = (inner - g.gapX * (g.columns - 1)) / g.columns
  const filled = g.rowHeights.filter((r) => r > 0).length || 1
  const grow = Math.max(0, h - g.head - g.pad - g.contentH) / filled
  let top = y + g.head
  g.rows.forEach((row, i) => {
    const rowH = g.rowHeights[i] + (g.rowHeights[i] > 0 ? grow : 0)
    for (const k of row) {
      const left = x + g.pad + k.col * (unit + g.gapX)
      const width = spanWidth(unit, k.span, g.gapX)
      if (isGroup(k)) place(k, left, top, width, rowH)
      else Object.assign(k, { x: left, y: top, width, height: rowH })
    }
    top += rowH + g.gapY
  })
}

function emit(n) {
  const { b } = n
  const cell = { x: n.x, y: n.y, width: n.width, height: n.height }
  const centre = { x: n.x + n.width / 2, y: n.y + n.height / 2 }
  const out = { ...b, cell, centre, box: cell }
  if (isSpace(n)) return out

  let offset = b.label ? b.label.y + b.label.height / 2 - b.centre.y : 0
  if (fills(n)) {
    const { width, height } = cell
    if (b.outline.kind === 'cylinder')
      out.outline = { ...b.outline, width, height, ry: capOf(width) }
    else {
      const rx = b.shape === 'stadium' ? Math.min(width, height) / 2 : b.outline.rx
      out.outline = { ...b.outline, width, height, rx }
    }
  } else {
    const { width, height } = b.box
    out.box = {
      x: n.x + (b.box.x - b.centre.x) + cell.width / 2,
      y: n.y + (b.box.y - b.centre.y) + cell.height / 2,
      width,
      height,
    }
  }
  if (b.label) {
    const { width, height } = b.label
    if (isGroup(n)) {
      out.label = { ...b.label, x: n.x + n.pad, y: n.y + geometry.block.titleTop }
    } else {
      if (b.outline.kind === 'rect') offset = 0
      out.label = { ...b.label, x: centre.x - width / 2, y: centre.y + offset - height / 2 }
    }
  }
  return out
}

const overlap = (a0, a1, b0, b1) => [Math.max(a0, b0), Math.min(a1, b1)]

// A straight vertical or horizontal line between two boxes that share columns or
// rows. Returns null when they share neither.
function straight(a, b) {
  const [x0, x1] = overlap(a.x, a.x + a.width, b.x, b.x + b.width)
  const [y0, y1] = overlap(a.y, a.y + a.height, b.y, b.y + b.height)
  if (x1 - x0 > 24 && y1 < y0) {
    const x = (x0 + x1) / 2
    const down = a.y < b.y
    return {
      axis: 'v',
      from: { x, y: down ? a.y + a.height : a.y },
      to: { x, y: down ? b.y : b.y + b.height },
    }
  }
  if (y1 - y0 > 16 && x1 < x0) {
    const y = (y0 + y1) / 2
    const right = a.x < b.x
    return {
      axis: 'h',
      from: { x: right ? a.x + a.width : a.x, y },
      to: { x: right ? b.x : b.x + b.width, y },
    }
  }
  return null
}

function clip(box, dx, dy) {
  const k = Math.min(
    dx ? box.width / 2 / Math.abs(dx) : Infinity,
    dy ? box.height / 2 / Math.abs(dy) : Infinity
  )
  return { x: box.x + box.width / 2 + dx * k, y: box.y + box.height / 2 + dy * k }
}

// The outermost group that holds `n` but not `other`.
function outerGroup(n, other, nodes) {
  const chain = (m) => {
    const list = []
    for (let p = m.b.parent; p !== undefined; p = nodes[p].b.parent) list.push(nodes[p])
    return list
  }
  const theirs = new Set([other, ...chain(other)])
  return (
    chain(n)
      .filter((g) => !theirs.has(g))
      .at(-1) ?? n
  )
}

function routeEdges(edges, nodes, placed) {
  const byId = new Map()
  nodes.forEach((n, i) => {
    if (!isSpace(n) && !byId.has(n.b.id)) byId.set(n.b.id, { n, box: placed[i].box })
  })

  const lines = edges.map((e) => {
    const a = byId.get(e.start)
    const b = byId.get(e.end)
    if (!a || !b || e.kind !== 'line') return null
    const line = straight(a.box, b.box)
    if (line) return { ...line, a, b }
    const dx = b.box.x + b.box.width / 2 - (a.box.x + a.box.width / 2)
    const dy = b.box.y + b.box.height / 2 - (a.box.y + a.box.height / 2)
    if (!dx && !dy) return null
    return { axis: null, from: clip(a.box, dx, dy), to: clip(b.box, -dx, -dy), a, b }
  })

  // Parallel arrows between the same two blocks sit side by side.
  const pairs = new Map()
  edges.forEach((e, i) => {
    if (!lines[i]?.axis) return
    const key = [e.start, e.end].sort().join('\n')
    pairs.set(key, [...(pairs.get(key) ?? []), i])
  })
  for (const list of pairs.values()) {
    if (list.length < 2) continue
    const vertical = lines[list[0]].axis === 'v'
    const room = Math.max(
      0,
      ...list.map((i) => (vertical ? edges[i].label?.width : edges[i].label?.height) ?? 0)
    )
    const step = Math.max(geometry.block.parallelGap, room + 8)
    list.forEach((i, k) => {
      const d = (k - (list.length - 1) / 2) * step
      const key = vertical ? 'x' : 'y'
      lines[i].from[key] += d
      lines[i].to[key] += d
    })
  }

  return edges.map((e, i) => {
    const line = lines[i]
    if (!line) return e
    const { from, to, a, b, axis } = line
    let mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
    if (axis) {
      // Center the label in the gap between groups, clear of their titles.
      const ga = outerGroup(a.n, b.n, nodes)
      const gb = outerGroup(b.n, a.n, nodes)
      const gap = straight(ga, gb)
      if (gap?.axis === axis) {
        const key = axis === 'v' ? 'y' : 'x'
        mid = { ...mid, [key]: (gap.from[key] + gap.to[key]) / 2 }
      }
    }
    const out = { ...e, points: [from, mid, to] }
    if (e.label)
      out.label = { ...e.label, x: mid.x - e.label.width / 2, y: mid.y - e.label.height / 2 }
    return out
  })
}

// Widens the gaps between top-level rows and columns until edge labels fit.
function fitGaps(root, nodes, edges) {
  const gaps = { column: geometry.block.columnGap, row: geometry.block.rowGap }
  const byId = new Map(nodes.filter((n) => !isSpace(n)).map((n) => [n.b.id, n]))
  const top = (n) => {
    while (n.b.parent !== undefined) n = nodes[n.b.parent]
    return n
  }
  for (const e of edges) {
    const a = byId.get(e.start)
    const b = byId.get(e.end)
    if (!e.label || !a || !b) continue
    const [ta, tb] = [top(a), top(b)]
    if (ta === tb) continue
    if (ta.row === tb.row) gaps.column = Math.max(gaps.column, e.label.width + 36)
    else gaps.row = Math.max(gaps.row, e.label.height + 32)
  }
  return gaps
}

export function layoutBlockGrid(layout) {
  const { root, nodes } = buildTree(layout)
  root.isRoot = true
  const size = measure(root, fitGaps(root, nodes, layout.edges))
  place(root, 0, 0, Math.ceil(size.w), size.h)
  const blocks = nodes.map(emit)
  const edges = routeEdges(layout.edges, nodes, blocks)

  let [x0, y0, x1, y1] = [0, 0, root.width, root.height]
  for (const e of edges) {
    if (!e.label) continue
    x0 = Math.min(x0, e.label.x)
    y0 = Math.min(y0, e.label.y)
    x1 = Math.max(x1, e.label.x + e.label.width)
    y1 = Math.max(y1, e.label.y + e.label.height)
  }
  return {
    ...layout,
    blocks,
    edges,
    bounds: {
      x: x0 - MARGIN,
      y: y0 - MARGIN,
      width: x1 - x0 + 2 * MARGIN,
      height: y1 - y0 + 2 * MARGIN,
    },
  }
}
