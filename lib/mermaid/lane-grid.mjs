// Layout for top-to-bottom swimlanes. Every lane has one main axis that the
// main path follows from top to bottom. Correction steps that loop back sit
// beside the step they branch from, and other side branches get their own
// column. Arrows are routed at right angles.

import { geometry } from './theme.mjs'

const BOXES = new Set(['rect', 'rounded', 'fr-rect'])
const isGate = (n) => n.shape === 'diam'
const isBox = (n) => BOXES.has(n.shape)

const DIRS = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }
const BLOCKED = 40
const sideOf = (sign) => (sign < 0 ? 'left' : 'right')

function canLayoutGrid(graph) {
  if (graph.direction !== 'TB' || !graph.nodes.length || !graph.groups.length) return false
  if (graph.groups.some((g) => g.parent !== undefined)) return false
  const lanes = new Set(graph.groups.map((g) => g.id))
  const ids = new Set(graph.nodes.map((n) => n.id))
  if (graph.nodes.some((n) => !lanes.has(n.parent))) return false
  return graph.edges.every(
    (e) => ids.has(e.source) && ids.has(e.target) && e.source !== e.target && !e.startLabel
  )
}

// ---------------------------------------------------------------- structure

function analyse(graph, info) {
  const laneIndex = new Map(graph.groups.map((g, i) => [g.id, i]))
  const nodes = new Map(
    graph.nodes.map((n, i) => [
      n.id,
      {
        id: n.id,
        i,
        w: n.width,
        h: n.height,
        shape: n.shape,
        lane: laneIndex.get(n.parent),
        out: [],
        in: [],
        succ: [],
        pred: [],
        back: [],
        backIn: [],
      },
    ])
  )
  const edges = graph.edges.map((e, i) => {
    const edge = {
      id: e.id,
      i,
      s: nodes.get(e.source),
      t: nodes.get(e.target),
      label: e.label ? { w: e.label.width, h: e.label.height } : null,
      twoWay: info.get(e.id)?.twoWay ?? false,
      yes: /^(yes|y|true|ok|ja|sí|si|oui)$/i.test((info.get(e.id)?.text ?? '').trim()),
      isBack: false,
    }
    edge.s.out.push(edge)
    edge.t.in.push(edge)
    return edge
  })
  const list = [...nodes.values()]

  // Mark the edges that close a loop, following the author's edge order.
  const state = new Map()
  const visit = (n) => {
    state.set(n, 1)
    for (const e of n.out) {
      if (!state.has(e.t)) visit(e.t)
      else if (state.get(e.t) === 1) e.isBack = true
    }
    state.set(n, 2)
  }
  for (const n of list) if (!n.in.length) visit(n)
  for (const n of list) if (!state.has(n)) visit(n)

  const add = (arr, v) => arr.includes(v) || arr.push(v)
  for (const e of edges) {
    if (e.isBack) {
      add(e.s.back, e.t)
      add(e.t.backIn, e.s)
    } else {
      add(e.s.succ, e.t)
      add(e.t.pred, e.s)
    }
  }

  const order = []
  const left = new Map(list.map((n) => [n, n.pred.length]))
  const queue = list.filter((n) => !n.pred.length)
  while (queue.length) {
    const n = queue.shift()
    order.push(n)
    for (const s of n.succ) {
      left.set(s, left.get(s) - 1)
      if (!left.get(s)) queue.push(s)
    }
  }
  for (const n of [...order].reverse()) {
    n.depth = n.succ.length ? 1 + Math.max(...n.succ.map((s) => s.depth)) : 0
  }
  return { list, edges, order }
}

// A detour branches off a step and only leads back, such as "fix errors".
// It may be a short chain of steps in the same lane.
function findDetours({ list }) {
  const detours = []
  for (const d of list) {
    if (d.pred.length !== 1 || d.backIn.length) continue
    const p = d.pred[0]
    if (p.lane !== d.lane || p.succ.length < 2) continue
    const chain = [d]
    let end = d
    while (
      end.succ.length === 1 &&
      !end.back.length &&
      chain.length < 3 &&
      end.succ[0].lane === p.lane &&
      end.succ[0].pred.length === 1 &&
      !end.succ[0].backIn.length
    ) {
      end = end.succ[0]
      chain.push(end)
    }
    if (end.succ.length || chain.some(isGate)) continue
    const entry = p.out.find((e) => e.t === d && !e.isBack)
    let targets = end.back
    if (!targets.length && entry.twoWay && chain.length === 1) targets = [p]
    if (!targets.length || targets.some((t) => t.lane !== p.lane || chain.includes(t))) continue
    detours.push({ p, chain, targets })
  }
  // Keep at least one way forward from every step.
  const kept = detours.filter((d) => d.p.succ.some((s) => !detours.some((o) => o.chain[0] === s)))
  for (const d of kept) for (const n of d.chain) n.detour = d
  return kept
}

function assignRows({ order }) {
  const step = (a, b) => {
    if (b.detour && b.detour.p === a) return 0
    return a.lane === b.lane ? 1 : 0
  }
  const taken = new Set()
  const key = (n, r) => `${n.lane}:${r}`
  const main = order.filter((n) => !n.detour)
  for (const n of main) {
    let r = Math.max(0, ...n.pred.map((p) => p.row + step(p, n)))
    const from = n.pred.filter((p) => p.row === r && p.lane !== n.lane)
    const blocked = (row) => {
      if (taken.has(key(n, row))) return true
      if (row !== from[0].row) return false
      return from.some((p) => {
        for (let l = Math.min(p.lane, n.lane) + 1; l < Math.max(p.lane, n.lane); l++) {
          if (taken.has(`${l}:${row}`)) return true
        }
        return false
      })
    }
    if (from.length) while (blocked(r)) r++
    n.row = r
    taken.add(key(n, r))
  }
  // Pull late starting points down next to where they join.
  for (const n of [...main].reverse()) {
    const succ = n.succ.filter((s) => !s.detour)
    if (n.pred.length || !succ.length) continue
    const r = Math.min(...succ.map((s) => s.row - step(n, s)))
    if (r > n.row && !taken.has(key(n, r))) {
      taken.delete(key(n, n.row))
      n.row = r
      taken.add(key(n, r))
    }
  }
}

// ---------------------------------------------------------------- columns

// Which way traffic leaves the lane around the given rows.
function traffic(lane, from, to, edges) {
  let sum = 0
  for (const e of edges) {
    if (e.s.lane === e.t.lane) continue
    const inner = e.s.lane === lane ? e.s : e.t.lane === lane ? e.t : null
    if (!inner) continue
    const outer = inner === e.s ? e.t : e.s
    if (inner.row >= from && inner.row <= to) sum += Math.sign(outer.lane - lane)
  }
  return sum
}

function assignColumns({ list, order, edges }, detours) {
  const cells = new Map()
  const key = (lane, row, col) => `${lane}:${row}:${col}`
  const free = (n, row, col) => !cells.has(key(n.lane, row, col))
  const put = (n, col) => {
    n.col = col
    cells.set(key(n.lane, n.row, col), n)
  }
  const main = order.filter((n) => !n.detour)

  const reaches = (from, to, seen = new Set()) =>
    from.succ.some((s) => s === to || (!seen.has(s) && seen.add(s) && reaches(s, to, seen)))
  // The way on keeps the axis: a path that continues over a dead end, then
  // "Yes", then the steps themselves over a shortcut past them, then the longest.
  for (const n of main) {
    const kids = n.succ.filter((s) => s.lane === n.lane && !s.detour)
    const weight = (s) =>
      (s.depth > 0 ? 100000 : 0) +
      (n.out.some((e) => e.t === s && e.yes) ? 10000 : 0) +
      (kids.some((o) => o !== s && reaches(o, s)) ? 0 : 5000) +
      s.depth
    n.main = kids.reduce((best, s) => (!best || weight(s) > weight(best) ? s : best), null)
  }

  // Side branches and detours of a lane share one side where possible, to save
  // width. That side faces away from the traffic with other lanes.
  const laneSide = new Map()
  const sideFor = (lane) => {
    if (!laneSide.has(lane)) {
      let sum = 0
      for (const d of detours) {
        if (d.p.lane !== lane) continue
        for (const n of [d.p, ...d.targets]) {
          for (const e of [...n.in, ...n.out])
            sum += Math.sign((e.s === n ? e.t : e.s).lane - lane) * 4
        }
      }
      for (const n of main) {
        if (n.lane !== lane || !n.pred.some((p) => p.lane === lane && p.main !== n)) continue
        if (n.pred.some((p) => p.lane === lane && p.main === n)) continue
        for (const e of [...n.in, ...n.out])
          sum -= Math.sign((e.s === n ? e.t : e.s).lane - lane) * 4
      }
      sum += traffic(lane, 0, Infinity, edges)
      laneSide.set(lane, sum > 0 ? -1 : 1)
    }
    return laneSide.get(lane)
  }
  const nearest = (n, base, prefer) => {
    for (let k = 1; ; k++) {
      for (const sign of [prefer, -prefer])
        if (free(n, n.row, base + sign * k)) return base + sign * k
    }
  }

  for (const n of main) {
    const preds = n.pred.filter((p) => p.lane === n.lane)
    const keep = preds.filter((p) => p.main === n).sort((a, b) => Math.abs(a.col) - Math.abs(b.col))
    if (keep.length && free(n, n.row, keep[0].col)) {
      put(n, keep[0].col)
    } else if (preds.length) {
      const p = preds[0]
      put(n, nearest(n, p.col, sideFor(n.lane)))
    } else {
      put(n, free(n, n.row, 0) ? 0 : nearest(n, 0, 1))
    }
  }

  // Cost of putting a detour on one side of its step. Infinity means no room.
  const span = ({ p, targets }) => p.row - Math.min(p.row, ...targets.map((t) => t.row))
  const score = ({ p, chain, targets }, sign) => {
    const top = p.row - span({ p, targets })
    const bottom = p.row + chain.length - 1
    const col = p.col + sign
    let cost = 0
    for (let r = p.row; r <= bottom; r++) if (!free(p, r, col)) return Infinity
    // An inner loop on the same side means the return arrow goes around it.
    for (let r = top; r < p.row; r++) {
      const other = cells.get(key(p.lane, r, col))
      if (other && !other.detour) return Infinity
      if (other) cost += 15
    }
    for (const t of targets) {
      for (let c = Math.min(t.col, col) + 1; c < Math.max(t.col, col); c++) {
        if (!free(p, t.row, c)) return Infinity
      }
    }
    for (const e of edges) {
      if (e.s.lane === e.t.lane) continue
      const lo = Math.min(e.s.row, e.t.row)
      const hi = Math.max(e.s.row, e.t.row)
      if (hi < top || lo > bottom) continue
      const inner = e.s.lane === p.lane ? e.s : e.t.lane === p.lane ? e.t : null
      if (!inner) {
        const [l, r] = [Math.min(e.s.lane, e.t.lane), Math.max(e.s.lane, e.t.lane)]
        if (l < p.lane && r > p.lane) cost += 5
        continue
      }
      const outer = inner === e.s ? e.t : e.s
      if (Math.sign(outer.lane - p.lane) !== sign) continue
      cost += inner === p || targets.includes(inner) ? BLOCKED : 12
    }
    return cost
  }
  for (const d of [...detours].sort((a, b) => span(a) - span(b))) {
    const { p, chain } = d
    const first = sideFor(p.lane)
    const sign = score(d, first) < BLOCKED ? first : -first
    if (score(d, sign) < BLOCKED) {
      d.side = sign
      for (let r = p.row - span(d); r < p.row; r++) if (!free(p, r, p.col + sign)) d.around = true
      chain.forEach((n, i) => {
        n.row = p.row + i
        put(n, p.col + sign)
      })
    } else {
      // No room beside the step: use a side column one row down.
      const prefer = first
      chain[0].row = p.row + 1
      const col = nearest(chain[0], p.col, prefer)
      d.side = Math.sign(col - p.col)
      d.below = true
      chain.forEach((n, i) => {
        n.row = p.row + 1 + i
        put(n, free(n, n.row, col) ? col : nearest(n, col, prefer))
      })
    }
  }

  // Close gaps in the rows.
  const used = [...new Set(list.map((n) => n.row))].sort((a, b) => a - b)
  for (const n of list) n.row = used.indexOf(n.row)
  return used.length
}

// ---------------------------------------------------------------- geometry

// Pairs of plain arrows between two boxes on one row run side by side.
const twin = (e, edges) => edges.find((o) => o.s === e.t && o.t === e.s)
const paired = (e, edges) => {
  const o = twin(e, edges)
  return Boolean(o && e.s.row === e.t.row && !e.label && !o.label && isBox(e.s) && isBox(e.t))
}

function place(graph, { list, edges }, rows) {
  const cfg = geometry.lane
  const colGap = Math.max(cfg.colGap, graph.spacing.node)
  const rowGap = graph.spacing.rank
  const margin = graph.diagramPadding ?? 0

  // Horizontal positions, lane by lane.
  const lanes = graph.groups.map((g, index) => ({
    id: g.id,
    index,
    title: g.title ?? { width: 0, height: 0 },
    nodes: list.filter((n) => n.lane === index),
  }))
  let x = margin
  for (const lane of lanes) {
    const cols = [...new Set(lane.nodes.map((n) => n.col))].sort((a, b) => a - b)
    const width = new Map(
      cols.map((c) => [c, Math.max(...lane.nodes.filter((n) => n.col === c).map((n) => n.w))])
    )
    // Labels on vertical arrows above or below a column need room too.
    const reach = new Map(cols.map((c) => [c, width.get(c) / 2]))
    for (const e of edges) {
      if (!e.label || e.s.row === e.t.row) continue
      const n = e.isBack ? e.s : e.t
      if (n.lane === lane.index) reach.set(n.col, Math.max(reach.get(n.col), e.label.w / 2))
    }
    const center = new Map()
    cols.forEach((c, i) => {
      if (!i) return center.set(c, 0)
      const prev = cols[i - 1]
      let dist = Math.max(
        (width.get(prev) + width.get(c)) / 2 + colGap,
        reach.get(prev) + reach.get(c) + 12
      )
      for (const e of edges) {
        if (e.s.lane !== lane.index || e.t.lane !== lane.index || e.s.row !== e.t.row) continue
        const [a, b] = e.s.col < e.t.col ? [e.s, e.t] : [e.t, e.s]
        if (a.col !== prev || b.col !== c) continue
        const need = e.label ? e.label.w + 32 : 36
        dist = Math.max(dist, (a.w + b.w) / 2 + need)
      }
      center.set(c, center.get(prev) + dist)
    })
    let lo = cols.length ? center.get(cols[0]) - reach.get(cols[0]) : -50
    let hi = cols.length ? center.get(cols.at(-1)) + reach.get(cols.at(-1)) : 50
    // Room for arrows that run around the outside of a column.
    let padL = cfg.padX
    let padR = cfg.padX
    for (const e of edges) {
      if (!e.isBack || e.s.lane !== lane.index || e.t.lane !== lane.index) continue
      const d = e.s.detour
      const simple = d && !d.below && !d.around && d.chain.length === 1
      if (simple) continue
      const extra = Math.max(18, e.label ? e.label.w / 2 + 10 : 0)
      if (d && d.side < 0) padL = Math.max(padL, cfg.padX + extra)
      else padR = Math.max(padR, cfg.padX + extra)
    }
    // Arrows that skip steps on the same axis run beside it.
    for (const e of edges) {
      if (e.isBack || e.s.lane !== lane.index || e.t.lane !== lane.index) continue
      if (e.s.col !== e.t.col || e.t.row - e.s.row < 2) continue
      if (!lane.nodes.some((n) => n.col === e.s.col && n.row > e.s.row && n.row < e.t.row)) continue
      const extra = Math.max(18, e.label ? e.label.w / 2 + 10 : 0)
      if (traffic(lane.index, e.s.row, e.t.row, edges) > 0) {
        e.around = -1
        padL = Math.max(padL, cfg.padX + extra)
      } else {
        e.around = 1
        padR = Math.max(padR, cfg.padX + extra)
      }
    }
    // Labels on handoffs between lanes.
    for (const e of edges) {
      if (!e.label || e.s.lane === e.t.lane || e.s.row !== e.t.row) continue
      const need = e.label.w / 2 + 14
      if (e.s.lane === lane.index || e.t.lane === lane.index) {
        const other = e.s.lane === lane.index ? e.t : e.s
        if (other.lane < lane.index) padL = Math.max(padL, need)
        else padR = Math.max(padR, need)
      }
    }
    let w = hi - lo + padL + padR
    const min = Math.max(cfg.minWidth, lane.title.width + 32)
    const slack = Math.max(0, min - w) / 2
    w += 2 * slack
    lane.x0 = x
    lane.w = Math.ceil(w)
    for (const n of lane.nodes) n.x = Math.round(x + padL + slack + center.get(n.col) - lo)
    x += lane.w
  }

  // Vertical positions.
  const head = Math.max(cfg.header, ...lanes.map((l) => l.title.height + 20))
  const rowH = Array.from({ length: rows }, () => 0)
  for (const n of list) rowH[n.row] = Math.max(rowH[n.row], n.h)
  const gap = Array.from({ length: rows }, () => rowGap)
  const widen = (r, v) => {
    if (r >= 0 && r < rows - 1) gap[r] = Math.max(gap[r], v)
  }
  for (const e of edges) {
    const { s, t, label } = e
    if (s.row === t.row) {
      if (e.isBack && !paired(e, edges)) {
        const need = (label ? label.h + 30 : 48) - (rowH[s.row] - Math.min(s.h, t.h)) / 2
        widen(t.row - 1, need)
        if (t.row === 0) widen(t.row, need)
      }
      continue
    }
    const aligned = s.x === t.x
    const slack = (n) => (rowH[n.row] - n.h) / 2
    if (!e.isBack) {
      if (label) {
        const need = label.h + 26 - slack(s) - (t.row === s.row + 1 ? slack(t) : 0)
        widen(s.row, need)
        if (!aligned) widen(t.row - 1, need)
      }
      if (!aligned && !isGate(s) && s.lane === t.lane) widen(s.row, rowGap + 8)
    } else {
      if (label && t.row === s.row - 1) widen(t.row, label.h + 26 - slack(s) - slack(t))
      if (s.lane !== t.lane) widen(t.row, rowGap + 14)
    }
  }
  const rowY = []
  let y = margin + head + cfg.padTop
  for (let r = 0; r < rows; r++) {
    rowY.push(y + rowH[r] / 2)
    y += rowH[r] + (r < rows - 1 ? gap[r] : 0)
  }
  for (const n of list) n.y = rowY[n.row]
  const bottom = y + cfg.padBottom
  return {
    lanes,
    rowY,
    rowH,
    gapY: (r) => rowY[r] + rowH[r] / 2 + gap[r] / 2,
    head,
    top: margin,
    bottom,
    left: margin,
    right: x,
    margin,
  }
}

// ---------------------------------------------------------------- routing

const port = (n, side, off = 0) => {
  const [dx, dy] = DIRS[side]
  return dx ? { x: n.x + (dx * n.w) / 2, y: n.y + off } : { x: n.x + off, y: n.y + (dy * n.h) / 2 }
}

function clean(points) {
  const out = []
  for (const p of points) {
    const last = out.at(-1)
    if (last && Math.abs(last.x - p.x) < 0.01 && Math.abs(last.y - p.y) < 0.01) continue
    const prev = out.at(-2)
    if (
      prev &&
      ((Math.abs(prev.x - last.x) < 0.01 && Math.abs(last.x - p.x) < 0.01) ||
        (Math.abs(prev.y - last.y) < 0.01 && Math.abs(last.y - p.y) < 0.01))
    ) {
      out[out.length - 1] = p
    } else out.push(p)
  }
  return out
}

const segs = (pts) =>
  pts.slice(1).map((b, i) => {
    const a = pts[i]
    return {
      a,
      b,
      flat: Math.abs(a.y - b.y) < 0.01,
      x0: Math.min(a.x, b.x),
      x1: Math.max(a.x, b.x),
      y0: Math.min(a.y, b.y),
      y1: Math.max(a.y, b.y),
      len: Math.abs(a.x - b.x) + Math.abs(a.y - b.y),
    }
  })

const hits = (s, n, m) =>
  s.x1 > n.x - n.w / 2 - m &&
  s.x0 < n.x + n.w / 2 + m &&
  s.y1 > n.y - n.h / 2 - m &&
  s.y0 < n.y + n.h / 2 + m

const overlap = (a, b, m = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + m

const segBox = (s) => ({
  x: (s.x0 + s.x1) / 2,
  y: (s.y0 + s.y1) / 2,
  w: s.x1 - s.x0,
  h: s.y1 - s.y0,
})

function route(g, geo) {
  const { list, edges } = g
  const done = []
  const ports = new Map()
  const portKey = (n, side) => `${n.id}\u0000${side}`
  const usedAt = (n, side) => ports.get(portKey(n, side)) ?? []

  const portCost = (e, n, side, isTarget) => {
    let c = 0
    for (const u of usedAt(n, side)) {
      if (u.isTarget && isTarget) c += e.isBack || u.e.isBack ? 400 : 60
      else if (!u.isTarget && !isTarget) c += 250
      else c += 2000
    }
    return c
  }

  const evaluate = (e, cand) => {
    const pts = clean(cand.pts)
    const ss = segs(pts)
    if (!ss.length) return null
    // Leave and arrive square to the sides.
    const [sx, sy] = DIRS[cand.from]
    const [tx, ty] = DIRS[cand.to]
    const f = ss[0]
    const l = ss.at(-1)
    if ((f.b.x - f.a.x) * sx + (f.b.y - f.a.y) * sy < 8) return null
    if ((l.a.x - l.b.x) * tx + (l.a.y - l.b.y) * ty < 8) return null
    let cost = cand.cost ?? 0
    for (let i = 0; i < ss.length; i++) {
      const s = ss[i]
      if (s.x0 < geo.left + 6 || s.x1 > geo.right - 6) return null
      if (s.y0 < geo.top + geo.head + 6 || s.y1 > geo.bottom - 6) return null
      for (const n of list) {
        if ((n === e.s && i === 0) || (n === e.t && i === ss.length - 1)) continue
        if (hits(s, n, n === e.s || n === e.t ? 4 : 10)) return null
      }
      cost += s.len
      if (i > 0) cost += 40
      if (ss.length > 1 && s.len < 14) cost += 80
      for (const o of done) {
        const merges = o.e.t === e.t && o.to === cand.to
        const splits = o.e.s === e.s && o.from === cand.from
        for (const q of o.ss) {
          if (q.flat === s.flat) {
            const dist = s.flat ? Math.abs(q.y0 - s.y0) : Math.abs(q.x0 - s.x0)
            const along = s.flat
              ? Math.min(q.x1, s.x1) - Math.max(q.x0, s.x0)
              : Math.min(q.y1, s.y1) - Math.max(q.y0, s.y0)
            if (along <= 0 || dist >= 12) continue
            if ((merges || splits) && dist < 0.5) continue
            if (cand.pair && dist >= 10) continue
            cost += 600 + along * 2
          } else {
            const [h, v] = s.flat ? [s, q] : [q, s]
            if (v.x0 > h.x0 - 1 && v.x0 < h.x1 + 1 && h.y0 > v.y0 - 1 && h.y0 < v.y1 + 1) {
              if (!merges && !splits) cost += 500
            }
          }
        }
      }
    }
    if (!cand.pair)
      cost += portCost(e, e.s, cand.from, false) + (cand.toff ? 0 : portCost(e, e.t, cand.to, true))
    if (e.label) {
      const room = Math.max(...ss.map((s) => s.len - (s.flat ? e.label.w : e.label.h)))
      if (room < 16) cost += 300 + (16 - room) * 5
    }
    return { ...cand, e, pts, ss, total: cost }
  }

  const commit = (r) => {
    done.push(r)
    r.e.route = r
    for (const [n, side, isTarget] of [
      [r.e.s, r.from, false],
      [r.e.t, r.to, true],
    ]) {
      if (isTarget && r.toff) continue
      const k = portKey(n, side)
      ports.set(k, [...(ports.get(k) ?? []), { e: r.e, isTarget }])
    }
  }

  const candidates = (e) => {
    const { s, t } = e
    const out = []
    const add = (from, to, mid, cost = 0, extra = {}) =>
      out.push({
        from,
        to,
        pts: [port(s, from, extra.off), ...mid, port(t, to, extra.toff ?? extra.off)],
        cost,
        ...extra,
      })
    const sign = Math.sign(t.x - s.x)
    const toward = sideOf(sign)
    const facing = sideOf(-sign)

    if (s.row === t.row) {
      add(toward, facing, [], 0, e.pair ? { off: e.pair, pair: true } : {})
      for (const [side, k] of [
        ['top', -1],
        ['bottom', 1],
      ]) {
        const y = s.y + k * (geo.rowH[s.row] / 2 + (e.label ? 22 : 18))
        const cost = k < 0 ? 200 : 240
        add(
          side,
          side,
          [
            { x: s.x, y },
            { x: t.x, y },
          ],
          cost
        )
        if (isBox(t)) {
          const toff = -sign * Math.round(t.w * 0.3)
          add(
            side,
            side,
            [
              { x: s.x, y },
              { x: t.x + toff, y },
            ],
            cost + 60,
            { toff }
          )
        }
      }
      return out
    }

    const down = t.row > s.row
    const leave = down ? 'bottom' : 'top'
    const arrive = down ? 'top' : 'bottom'
    const near = geo.gapY(down ? s.row : s.row - 1)
    const far = geo.gapY(down ? t.row - 1 : t.row)

    if (Math.abs(s.x - t.x) < 0.5) {
      add(leave, arrive, [], 0)
    } else {
      const elbowOut = [{ x: t.x, y: s.y }]
      const elbowIn = [{ x: s.x, y: t.y }]
      if (down) {
        const sideFirst = isGate(s) || s.lane !== t.lane
        add(toward, arrive, elbowOut, sideFirst ? 0 : 60)
        add(leave, facing, elbowIn, sideFirst ? 90 : 70)
        add(
          leave,
          arrive,
          [
            { x: s.x, y: near },
            { x: t.x, y: near },
          ],
          sideFirst ? 120 : 0
        )
        if (far !== near)
          add(
            leave,
            arrive,
            [
              { x: s.x, y: far },
              { x: t.x, y: far },
            ],
            100
          )
      } else {
        add(leave, facing, elbowIn, 0)
        add(toward, arrive, elbowOut, 150)
        add(
          leave,
          arrive,
          [
            { x: s.x, y: near },
            { x: t.x, y: near },
          ],
          200
        )
        // Beside an arrow that already uses the middle of that side.
        if (isBox(t)) {
          const toff = -sign * Math.round(t.w * 0.3)
          add(
            leave,
            arrive,
            [
              { x: s.x, y: far },
              { x: t.x + toff, y: far },
            ],
            160,
            { toff }
          )
          if (near !== far)
            add(
              leave,
              arrive,
              [
                { x: s.x, y: near },
                { x: t.x + toff, y: near },
              ],
              180,
              { toff }
            )
        }
      }
    }
    // Around the outside.
    const lo = Math.min(s.row, t.row)
    const hi = Math.max(s.row, t.row)
    const span = list.filter(
      (n) =>
        n.row >= lo &&
        n.row <= hi &&
        n.lane >= Math.min(s.lane, t.lane) &&
        n.lane <= Math.max(s.lane, t.lane)
    )
    const prefer = e.around ?? s.detour?.side ?? 1
    for (const k of [prefer, -prefer]) {
      const side = sideOf(k)
      const edge =
        k > 0
          ? Math.max(...span.map((n) => n.x + n.w / 2))
          : Math.min(...span.map((n) => n.x - n.w / 2))
      const bias = (k === prefer ? 0 : 60) + (down && !e.around ? 250 : 100)
      for (const off of [22, 14, 34]) {
        const x = edge + k * off
        add(
          side,
          side,
          [
            { x, y: s.y },
            { x, y: t.y },
          ],
          bias
        )
      }
      if (down) {
        const x = edge + k * 22
        add(
          leave,
          side,
          [
            { x: s.x, y: near },
            { x, y: near },
            { x, y: t.y },
          ],
          bias + 60
        )
      }
    }
    return out
  }

  for (const e of edges) if (paired(e, edges)) e.pair = e.isBack ? 7 : -7

  const rank = (e) => {
    if (!e.isBack && Math.abs(e.s.x - e.t.x) < 0.5) return 0
    if (e.s.row === e.t.row) return 1
    if (e.isBack && e.s.detour) return 2
    return e.isBack ? 4 : 3
  }
  const sorted = [...edges].sort(
    (a, b) =>
      rank(a) - rank(b) || Math.abs(a.s.row - a.t.row) - Math.abs(b.s.row - b.t.row) || a.i - b.i
  )
  for (const e of sorted) {
    let best = null
    for (const c of candidates(e)) {
      const r = evaluate(e, c)
      if (r && (!best || r.total < best.total)) best = r
    }
    if (!best || best.total > 1500) {
      const found = search(e, list, geo, done, (n, side, isT) => portCost(e, n, side, isT))
      const r = found && evaluate(e, { ...found, cost: 100 })
      if (r && (!best || r.total < best.total)) best = r
    }
    if (!best) return false
    commit(best)
  }
  return true
}

// Shortest right-angled path around the boxes, for arrows no simple shape fits.
function search(e, list, geo, done, portCost) {
  const M = 16
  const uniq = (vals, lo, hi) =>
    [...new Set(vals.map((v) => Math.round(v * 10) / 10))]
      .filter((v) => v >= lo && v <= hi)
      .sort((a, b) => a - b)
  const xs = uniq(
    [
      ...list.flatMap((n) => [n.x, n.x - n.w / 2 - M, n.x + n.w / 2 + M]),
      ...geo.lanes.flatMap((l) => [l.x0 + 10, l.x0 + l.w - 10]),
    ],
    geo.left + 8,
    geo.right - 8
  )
  const ys = uniq(
    [
      ...list.flatMap((n) => [n.y, n.y - n.h / 2 - M, n.y + n.h / 2 + M]),
      ...geo.rowY.slice(0, -1).map((_, r) => geo.gapY(r)),
    ],
    geo.top + geo.head + 8,
    geo.bottom - 8
  )
  const find = (arr, v) => arr.findIndex((a) => Math.abs(a - v) < 0.11)
  const sides = ['top', 'bottom', 'left', 'right']
  const stub = (n, side) => {
    const p = port(n, side)
    const [dx, dy] = DIRS[side]
    return { x: p.x + dx * M, y: p.y + dy * M }
  }
  const W = xs.length
  const blocked = new Uint8Array(W * ys.length)
  for (const n of list) {
    for (let i = 0; i < W; i++) {
      if (Math.abs(xs[i] - n.x) >= n.w / 2 + 10) continue
      for (let j = 0; j < ys.length; j++) {
        if (Math.abs(ys[j] - n.y) < n.h / 2 + 10) blocked[j * W + i] = 1
      }
    }
  }
  const others = done.flatMap((o) => o.ss)
  const penalty = (x, y, horiz) => {
    let c = 0
    for (const q of others) {
      if (q.flat === horiz) {
        if (
          horiz
            ? Math.abs(q.y0 - y) < 10 && x > q.x0 && x < q.x1
            : Math.abs(q.x0 - x) < 10 && y > q.y0 && y < q.y1
        )
          c += 200
      } else if (
        horiz
          ? Math.abs(q.x0 - x) < 1 && y > q.y0 && y < q.y1
          : Math.abs(q.y0 - y) < 1 && x > q.x0 && x < q.x1
      ) {
        c += 400
      }
    }
    return c
  }

  // Binary heap of [cost, state].
  const heap = []
  const push = (item) => {
    heap.push(item)
    let i = heap.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (heap[p][0] <= heap[i][0]) break
      ;[heap[p], heap[i]] = [heap[i], heap[p]]
      i = p
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const a = 2 * i + 1
        const b = a + 1
        let m = i
        if (a < heap.length && heap[a][0] < heap[m][0]) m = a
        if (b < heap.length && heap[b][0] < heap[m][0]) m = b
        if (m === i) break
        ;[heap[m], heap[i]] = [heap[i], heap[m]]
        i = m
      }
    }
    return top
  }

  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
  const dirOf = (dx, dy) => steps.findIndex(([a, b]) => a === dx && b === dy)
  const dist = new Map()
  const prev = new Map()
  const origin = new Map()
  const goals = new Map()
  for (const side of sides) {
    const p = stub(e.s, side)
    const [i, j] = [find(xs, p.x), find(ys, p.y)]
    if (i >= 0 && j >= 0 && !blocked[j * W + i]) {
      const st = (j * W + i) * 4 + dirOf(...DIRS[side])
      const c = portCost(e.s, side, false)
      dist.set(st, c)
      origin.set(st, side)
      push([c, st])
    }
    const q = stub(e.t, side)
    const [k, l] = [find(xs, q.x), find(ys, q.y)]
    if (k >= 0 && l >= 0) goals.set(l * W + k, side)
  }
  let best = null
  while (heap.length) {
    const [c, st] = pop()
    if (c > dist.get(st)) continue
    if (best && c >= best.c) break
    const cell = st >> 2
    const d = st & 3
    const goal = goals.get(cell)
    if (goal) {
      const [gx, gy] = DIRS[goal]
      const total = c + portCost(e.t, goal, true) + (dirOf(-gx, -gy) === d ? 0 : 40)
      if (!best || total < best.c) best = { c: total, st, to: goal }
    }
    const i = cell % W
    const j = (cell - i) / W
    for (let nd = 0; nd < 4; nd++) {
      if (nd === (d ^ 1)) continue
      const ni = i + steps[nd][0]
      const nj = j + steps[nd][1]
      if (ni < 0 || nj < 0 || ni >= W || nj >= ys.length) continue
      const nc = nj * W + ni
      if (blocked[nc]) continue
      const len = Math.abs(xs[ni] - xs[i]) + Math.abs(ys[nj] - ys[j])
      const horiz = nd < 2
      const cost =
        c +
        len +
        (nd === d ? 0 : 40) +
        penalty(xs[ni], ys[nj], horiz) +
        penalty((xs[ni] + xs[i]) / 2, (ys[nj] + ys[j]) / 2, horiz)
      const ns = nc * 4 + nd
      if (cost < (dist.get(ns) ?? Infinity)) {
        dist.set(ns, cost)
        prev.set(ns, st)
        origin.set(ns, origin.get(st))
        push([cost, ns])
      }
    }
  }
  if (!best) return null
  const mid = []
  for (let st = best.st; st !== undefined; st = prev.get(st)) {
    const cell = st >> 2
    mid.unshift({ x: xs[cell % W], y: ys[Math.floor(cell / W)] })
  }
  const from = origin.get(best.st)
  const a = port(e.s, from)
  const b = port(e.t, best.to)
  // Snap the rounded grid points back onto the exact port lines.
  const snap = (p, side) => {
    for (const m of mid) {
      if (DIRS[side][0] && Math.abs(m.y - p.y) < 0.2) m.y = p.y
      if (DIRS[side][1] && Math.abs(m.x - p.x) < 0.2) m.x = p.x
    }
  }
  snap(a, from)
  snap(b, best.to)
  return { from, to: best.to, pts: [a, ...mid, b] }
}

// ---------------------------------------------------------------- labels

function placeLabels({ list, edges }, geo) {
  const placed = []
  const seams = geo.lanes.slice(1).map((l) => l.x0)
  for (const e of edges) {
    if (!e.label) continue
    const { w, h } = e.label
    const { ss } = e.route
    let best = null
    let travelled = 0
    ss.forEach((s, i) => {
      const along = s.flat ? w : h
      // Keep clear of corners and of the arrowhead.
      const lead = i === 0 ? 8 : 10
      const tail = i === ss.length - 1 ? 16 : 10
      const room = s.len - along - lead - tail
      const stops = room > 0 ? [0.5, 0.35, 0.65, 0.2, 0.8, 0, 1] : [0.5]
      for (const t of stops) {
        const d = room > 0 ? lead + along / 2 + room * t : Math.max(along / 2, (s.len - 6) / 2)
        const k = d / s.len
        const box = { x: s.a.x + (s.b.x - s.a.x) * k, y: s.a.y + (s.b.y - s.a.y) * k, w, h }
        let cost = Math.abs(t - 0.5) * 60
        // Answers belong near their gateway, other labels near the middle.
        cost += e.isBack ? 0 : (travelled + (i ? 40 : 0)) * 0.5
        if (room < 0) cost += 300 - room * 20
        for (const n of list) {
          if (overlap(box, n, 4)) cost += 2000
          else if (overlap(box, n, 8)) cost += 20
        }
        for (const p of placed) if (overlap(box, p, 6)) cost += 2000
        for (const o of edges) {
          if (o === e) continue
          if (o.route.ss.some((q) => overlap(box, segBox(q), 5))) cost += 1500
        }
        if (box.x - w / 2 < geo.left + 4 || box.x + w / 2 > geo.right - 4) cost += 1000
        if (!s.flat && seams.some((x) => Math.abs(x - box.x) < w / 2 + 2)) cost += 100
        if (!best || cost < best.cost) best = { cost, box }
      }
      travelled += s.len
    })
    placed.push(best.box)
    e.at = { x: best.box.x, y: best.box.y }
  }
}

// ---------------------------------------------------------------- entry

// `info` maps edge ids to { twoWay, text }.
export function layoutLaneGrid(graph, info = new Map()) {
  if (!canLayoutGrid(graph)) return null
  const g = analyse(graph, info)
  const detours = findDetours(g)
  assignRows(g)
  const rows = assignColumns(g, detours)
  const geo = place(graph, g, rows)
  if (!route(g, geo)) return null
  placeLabels(g, geo)

  const height = geo.bottom - geo.top
  return {
    width: geo.right + geo.margin,
    height: geo.bottom + geo.margin,
    direction: 'TB',
    nodes: new Map(g.list.map((n) => [n.id, { x: n.x, y: n.y, width: n.w, height: n.h }])),
    groups: new Map(
      geo.lanes.map((l) => {
        const x = l.x0 + l.w / 2
        return [
          l.id,
          {
            x,
            y: geo.top + height / 2,
            width: l.w,
            height,
            title: { x, y: geo.top + geo.head / 2 },
          },
        ]
      })
    ),
    edges: new Map(
      g.edges.map((e) => {
        const { pts, from, to, ss } = e.route
        const points = pts.map((p, i) => ({
          x: p.x,
          y: p.y,
          axis: ss[Math.max(0, i - 1)].flat ? 'h' : 'v',
        }))
        return [
          e.id,
          { points, ports: { source: from, target: to }, ...(e.at ? { label: e.at } : {}) },
        ]
      })
    ),
  }
}
