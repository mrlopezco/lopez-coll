// Fixed grid layout for architecture diagrams. Every service sits in the cell
// the author gave it, and groups wrap around their services. Cells have one
// size, so several diagrams that share a grid line up with each other.

import { DiagramError } from './classes.mjs'
import { geometry } from './theme.mjs'

const OUT = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }
const sideways = (side) => side === 'left' || side === 'right'

// Reads and checks `grid.placements` against the parsed model.
export function readArchGrid(config, model) {
  if (config.layout !== 'grid') return null
  const { placements = {}, ...rest } = config.grid ?? {}
  if (model.junctions?.length) {
    throw new DiagramError('Grid layout does not support junctions. Connect services directly.')
  }
  if (model.edges.some((e) => e.lhsGroup || e.rhsGroup)) {
    throw new DiagramError('Grid layout does not support {group} edges. Connect services directly.')
  }
  const ids = new Set(model.services.map((s) => s.id))
  const cells = new Map()
  const taken = new Map()
  for (const [id, p] of Object.entries(placements)) {
    if (!ids.has(id)) {
      throw new DiagramError(`grid.placements: no service is called "${id}".`)
    }
    if (!Number.isInteger(p?.row) || !Number.isInteger(p?.column)) {
      throw new DiagramError(`grid.placements.${id} needs a row and a column.`)
    }
    const key = `${p.row},${p.column}`
    if (taken.has(key)) {
      throw new DiagramError(
        `grid.placements: "${taken.get(key)}" and "${id}" share row ${p.row}, column ${p.column}.`
      )
    }
    taken.set(key, id)
    cells.set(id, { row: p.row, column: p.column })
  }
  const missing = [...ids].filter((id) => !cells.has(id))
  if (missing.length) {
    throw new DiagramError(
      `Grid layout needs a cell for every service. Add ${missing.map((id) => `"${id}"`).join(', ')} to grid.placements.`
    )
  }
  return { cells, ...rest }
}

function groupSpans(graph, cells) {
  const byId = new Map(graph.groups.map((g) => [g.id, g]))
  const spans = new Map()
  const chain = (id) => {
    const out = []
    for (let g = byId.get(id); g; g = byId.get(g.parent)) out.push(g.id)
    return out
  }
  for (const n of graph.nodes) {
    const { row, column } = cells.get(n.id)
    for (const id of chain(n.parent)) {
      const s = spans.get(id) ?? { r0: row, r1: row, c0: column, c1: column, depth: 0 }
      spans.set(id, {
        ...s,
        r0: Math.min(s.r0, row),
        r1: Math.max(s.r1, row),
        c0: Math.min(s.c0, column),
        c1: Math.max(s.c1, column),
      })
    }
  }
  for (const id of spans.keys()) {
    chain(id)
      .slice(1)
      .forEach((outer, i) => {
        const s = spans.get(outer)
        s.depth = Math.max(s.depth, i + 1)
      })
  }
  return { spans, chain }
}

// Top-level groups that sit above one another get the same width.
function alignStacks(graph, spans, cells) {
  const top = graph.groups.filter((g) => g.parent === undefined && spans.has(g.id))
  const list = top.map((g) => spans.get(g.id))
  const loose = graph.nodes.filter((n) => n.parent === undefined).map((n) => cells.get(n.id))
  for (const a of list) {
    const stack = list.filter(
      (b) => b === a || ((b.r1 < a.r0 || b.r0 > a.r1) && b.c0 <= a.c1 && b.c1 >= a.c0)
    )
    const beside =
      list.some((b) => b !== a && b.r0 <= a.r1 && b.r1 >= a.r0) ||
      loose.some((c) => c.row >= a.r0 && c.row <= a.r1)
    if (beside) continue
    a.span = { c0: Math.min(...stack.map((s) => s.c0)), c1: Math.max(...stack.map((s) => s.c1)) }
  }
  for (const s of list) if (s.span) Object.assign(s, s.span)
}

function route(a, sa, b, sb, midY) {
  if (sideways(sa) === sideways(sb)) {
    if (sideways(sa)) {
      if (a.y === b.y && sa !== sb) return [a, b]
      const x =
        sa === sb
          ? sa === 'left'
            ? Math.min(a.x, b.x) - 24
            : Math.max(a.x, b.x) + 24
          : (a.x + b.x) / 2
      return [a, { x, y: a.y }, { x, y: b.y }, b]
    }
    if (a.x === b.x && sa !== sb) return [a, b]
    const y =
      sa === sb
        ? sa === 'top'
          ? Math.min(a.y, b.y) - 24
          : Math.max(a.y, b.y) + 24
        : (midY ?? (a.y + b.y) / 2)
    return [a, { x: a.x, y }, { x: b.x, y }, b]
  }
  return sideways(sa) ? [a, { x: b.x, y: a.y }, b] : [a, { x: a.x, y: b.y }, b]
}

const hits = (p, q, r) =>
  Math.max(p.x, q.x) > r.x0 &&
  Math.min(p.x, q.x) < r.x1 &&
  Math.max(p.y, q.y) > r.y0 &&
  Math.min(p.y, q.y) < r.y1

export function layoutArchGrid({ graph, view, iconSize, spec }) {
  const g = geometry.architecture
  const k = g.grid
  const { cells } = spec
  const all = [...cells.values()]
  const first = Math.min(1, ...all.map((c) => c.column))
  const firstRow = Math.min(1, ...all.map((c) => c.row))
  const cols = Math.max(spec.columns ?? 0, ...all.map((c) => c.column - first + 1))
  const rows = Math.max(...all.map((c) => c.row - firstRow + 1))
  const at = new Map(
    [...cells].map(([id, c]) => [id, { row: c.row - firstRow, column: c.column - first }])
  )

  const labels = graph.nodes.map((n) => view.get(n.id)?.label).filter(Boolean)
  const cellW = Math.max(k.cellWidth, ...labels.map((l) => Math.ceil(l.width)))
  const labelH = Math.max(k.labelHeight, ...labels.map((l) => l.height))
  const bodyH = iconSize + g.labelGap + labelH
  const colGap = spec.columnGap ?? k.columnGap
  const rowGap = spec.rowGap ?? k.rowGap

  const { spans, chain } = groupSpans(graph, at)
  alignStacks(graph, spans, at)

  const pad = (id) => {
    const title = view.get(id)?.title
    const extra = spans.get(id).depth * k.nest
    return {
      side: k.padX + extra,
      top: (title ? g.titleTop + title.height + g.titleGap : k.padY) + extra,
      bottom: k.padY + extra,
    }
  }
  // Room each row and column needs around its cells for group borders.
  const above = Array(rows).fill(0)
  const below = Array(rows).fill(0)
  const before = Array(cols).fill(0)
  const after = Array(cols).fill(0)
  for (const [id, s] of spans) {
    const p = pad(id)
    above[s.r0] = Math.max(above[s.r0], p.top)
    below[s.r1] = Math.max(below[s.r1], p.bottom)
    before[s.c0] = Math.max(before[s.c0], p.side)
    after[s.c1] = Math.max(after[s.c1], p.side)
  }
  const place = (n, size, lead, trail, gap) => {
    const out = []
    let pos = k.margin + lead[0]
    for (let i = 0; i < n; i++) {
      out.push(pos)
      if (i < n - 1) {
        const borders = trail[i] + lead[i + 1]
        pos += size + borders + (borders ? Math.max(gap, k.groupGap) : gap)
      }
    }
    return { out, end: pos + size + trail[n - 1] + k.margin }
  }
  const xs = place(cols, cellW, before, after, colGap)
  const ys = place(rows, bodyH, above, below, rowGap)

  const nodes = new Map()
  const spots = new Map()
  for (const n of graph.nodes) {
    const { row, column } = at.get(n.id)
    const label = view.get(n.id)?.label
    const x = xs.out[column] + cellW / 2
    const top = ys.out[row]
    const height = iconSize + (label ? 2 * g.labelGap + label.height : 0)
    nodes.set(n.id, { x, y: top + height / 2, width: iconSize, height })
    spots.set(n.id, { x, top, bottom: top + height, row, groups: chain(n.parent), label })
  }

  const groups = new Map()
  const rects = new Map()
  for (const [id, s] of spans) {
    const p = pad(id)
    const r = {
      x0: xs.out[s.c0] - p.side,
      x1: xs.out[s.c1] + cellW + p.side,
      y0: ys.out[s.r0] - p.top,
      y1: ys.out[s.r1] + bodyH + p.bottom,
    }
    rects.set(id, r)
    groups.set(id, {
      x: (r.x0 + r.x1) / 2,
      y: (r.y0 + r.y1) / 2,
      width: r.x1 - r.x0,
      height: r.y1 - r.y0,
      title: { x: r.x0 + g.titleInset + (view.get(id)?.title?.width ?? 0) / 2, y: r.y0 },
    })
  }

  const port = (s, side) => {
    const [dx] = OUT[side]
    if (dx) return { x: s.x + (dx * iconSize) / 2, y: s.top + iconSize / 2 }
    return { x: s.x, y: side === 'top' ? s.top : s.bottom }
  }

  // The open stretch between two rows, clear of group borders and titles.
  const channel = (a, b) => {
    const [hi, lo] = a.row < b.row ? [a, b] : [b, a]
    if (hi.row === lo.row) return null
    return {
      y0: ys.out[hi.row] + bodyH + below[hi.row],
      y1: ys.out[hi.row + 1] - above[hi.row + 1],
    }
  }

  const edges = new Map()
  const tags = new Map()
  const warnings = []
  const edgeLabels = spec.edgeLabels ?? new Map()
  for (const e of graph.edges) {
    const a = spots.get(e.source)
    const b = spots.get(e.target)
    const { source: sa, target: sb } = e.sides
    const gap = channel(a, b)
    const midY = gap ? (gap.y0 + gap.y1) / 2 : undefined
    const points = route(port(a, sa), sa, port(b, sb), sb, midY)
    edges.set(e.id, { points, ports: { source: sa, target: sb } })

    for (const [id, s] of spots) {
      if (id === e.source || id === e.target) continue
      const half = Math.max(iconSize, s.label?.width ?? 0) / 2
      const r = { x0: s.x - half, x1: s.x + half, y0: s.top, y1: s.bottom }
      if (points.some((p, i) => i > 0 && hits(points[i - 1], p, r))) {
        warnings.push(`The arrow from "${e.source}" to "${e.target}" runs through "${id}".`)
      }
    }

    const label = edgeLabels.get(e.id)
    if (!label) continue
    let best = 1
    const len = (i) => Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    for (let i = 2; i < points.length; i++) if (len(i) > len(best)) best = i
    const [p, q] = [points[best - 1], points[best]]
    const width = label.width + 2 * k.tagPadX
    const height = label.height + 2 * k.tagPadY
    const crosses = a.groups.join() !== b.groups.join()
    let x = (p.x + q.x) / 2
    let y = (p.y + q.y) / 2
    if (p.x === q.x) {
      if (crosses && gap) y = midY
      x += k.tagOffset + width / 2
    } else {
      y -= k.tagOffset + height / 2
    }
    tags.set(e.id, { x, y, width, height, label })
  }

  let width = xs.end
  let height = ys.end
  for (const t of tags.values()) width = Math.max(width, t.x + t.width / 2 + k.margin)
  for (const { points } of edges.values()) {
    for (const p of points) {
      width = Math.max(width, p.x + k.margin)
      height = Math.max(height, p.y + k.margin)
    }
  }
  return { laid: { width, height, nodes, edges, groups, direction: 'TB' }, tags, warnings }
}
