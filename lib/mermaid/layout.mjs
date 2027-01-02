// Layout adjustments applied through Mermaid's postLayout hook.
// They read internal fields of the pinned Mermaid 13.0.0 renderers, so each
// adjustment checks that those fields exist and stops the build when they don't.

import { layoutArchGrid } from './arch-grid.mjs'
import { layoutBlockGrid } from './block-grid.mjs'
import { layoutLaneGrid } from './lane-grid.mjs'
import { layoutLanes } from './lanes.mjs'
import { EDGE_FONT_SIZE, FONT_SIZE, WIDTH_BUDGET, geometry } from './theme.mjs'

const BOLD = 1
const BOXES = new Set(['rect', 'rounded', 'fr-rect'])
const EVENTS = new Set(['circle', 'dbl-circ'])
const SMALL_EVENTS = new Set(['sm-circ', 'fr-circ'])

// Scratch space of the render in progress. Rendering is synchronous, so
// concurrent diagrams never share it.
let active = null

export function withLayoutState(state, draw) {
  active = state
  try {
    return draw()
  } finally {
    active = null
  }
}

function expectInternals(ok, what) {
  if (!ok) {
    throw new Error(
      `Mermaid's internal ${what} layout has changed. Update lib/mermaid/layout.mjs for this Mermaid version.`
    )
  }
}

const isSideways = (direction) => direction === 'LR' || direction === 'RL'

// Room around an edge label.
const labelRoom = (label, roomX = 0, roomY = 0) => ({
  width: label.width + 16 + roomX,
  height: label.height + 8 + roomY,
})

const font = (ctx, size = FONT_SIZE) => ({
  family: ctx.theme.value('fontFamily'),
  size,
  weight: 400,
})

function boldWidth(label, ctx, size = FONT_SIZE) {
  let widest = 0
  label.lines.forEach((line, i) => {
    const width = line.reduce(
      (sum, run) => sum + ctx.measurer.width(run.text, font(ctx, size), (run.style ?? 0) | BOLD),
      label.indents?.[i] ?? 0
    )
    widest = Math.max(widest, width)
  })
  return widest
}

function boldLabel(label, ctx, size = FONT_SIZE) {
  const width = boldWidth(label, ctx, size)
  return {
    ...label,
    width,
    lines: label.lines.map((line) => line.map((run) => ({ ...run, bold: true }))),
  }
}

function scaleLabel(label, k) {
  if (label.baselines || label.left) return label
  return {
    ...label,
    width: label.width * k,
    height: label.height * k,
    lineHeight: label.lineHeight * k,
    baseline: label.baseline * k,
    widths: label.widths?.map((w) => w * k),
  }
}

// Re-wraps a plain label at another width. Returns null for styled labels.
function rewrap(label, ctx, maxWidth, paragraphs) {
  const runs = label.lines.flat()
  if (label.left || label.baselines || runs.some((r) => r.style || r.kind || r.attrs || r.link)) {
    return null
  }
  const f = font(ctx)
  const measure = (t) => ctx.measurer.width(t, f, 0)
  const source = paragraphs ?? [runs.map((r) => r.text).join(' ')]
  const lines = []
  for (const paragraph of source) {
    let current = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = current ? `${current} ${word}` : word
      if (current && measure(next) > maxWidth) {
        lines.push(current)
        current = word
      } else current = next
    }
    if (current) lines.push(current)
  }
  const widths = lines.map(measure)
  return {
    ...label,
    lines: lines.map((text, i) => [{ text, style: 0, width: widths[i] }]),
    indents: lines.map(() => 0),
    widths,
    width: Math.max(0, ...widths),
    height: lines.length * label.lineHeight,
  }
}

// Re-wraps a label whose paragraphs are each wholly bold or wholly plain.
function rewrapStyled(label, ctx, maxWidth, raw) {
  const runs = label.lines.flat()
  if (typeof raw !== 'string' || label.left || label.baselines) return null
  if (runs.some((r) => (r.style ?? 0) > BOLD || r.kind || r.attrs || r.link)) return null
  const parts = raw.split(LINE_BREAK).map((p) => {
    const bold = /^\s*(<b>.*<\/b>|\*\*.*\*\*)\s*$/i.exec(p)
    return { text: bold ? p.replace(/<\/?b>|\*\*/gi, '') : p, bold: Boolean(bold) }
  })
  const drawn = runs.map((r) => r.text).join('')
  if (squash(parts.map((p) => p.text).join('')) !== squash(drawn)) return null
  const f = font(ctx)
  const lines = []
  for (const { text, bold } of parts) {
    const style = bold ? BOLD : 0
    const measure = (t) => ctx.measurer.width(t, f, style)
    let current = ''
    const push = () => lines.push({ text: current, style, width: measure(current) })
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const next = current ? `${current} ${word}` : word
      if (current && measure(next) > maxWidth) {
        push()
        current = word
      } else current = next
    }
    if (current) push()
  }
  if (!lines.length) return null
  const widths = lines.map((l) => l.width)
  return {
    ...label,
    lines: lines.map((l) => [l.style ? { ...l, bold: true } : l]),
    indents: lines.map(() => 0),
    widths,
    width: Math.max(...widths),
    height: lines.length * label.lineHeight,
  }
}

const squash = (s) => s.replace(/\s+/g, '')

const LINE_BREAK = /<br\s*\/?>|\n/i

// The author's own line breaks, or null when the label holds markup.
function splitParagraphs(raw, label) {
  if (typeof raw !== 'string') return null
  const parts = raw.split(LINE_BREAK)
  const drawn = label.lines
    .flat()
    .map((r) => r.text)
    .join('')
  return squash(parts.join('')) === squash(drawn) ? parts : null
}

const paragraphsOf = (v) =>
  v.vertex?.labelType === 'markdown' ? null : splitParagraphs(v.vertex?.text, v.label)

function diamondSize(label) {
  const { minWidth, minHeight, maxHeight, slack } = geometry.diamond
  // The label box fits inside a rhombus when w/W + h/H <= 1.
  const tw = label.width + slack
  const th = label.height + slack / 2
  let h = Math.min(maxHeight, Math.max(minHeight, th * 2.1))
  h = Math.max(h, th * 1.6)
  const w = Math.max(minWidth, tw / (1 - th / h))
  return { w: Math.ceil(w), h: Math.ceil(h) }
}

function sizeNodes(flow, ctx, { grid, lanes }) {
  const { box, event } = geometry
  const padX = grid || lanes ? box.densePadX : box.padX
  const extra = (v) => 2 * padX + (v.shape === 'fr-rect' ? 16 : 0)
  const natural = (v) => v.label.width + extra(v)
  const boxes = flow.nodes.filter((v) => BOXES.has(v.shape))
  const widest = Math.max(box.minWidth, ...boxes.map(natural))
  const uniform = Math.min(widest, box.maxUniformWidth)

  // Let a wrapped label use the full width of its box.
  for (const v of boxes) {
    const parts = paragraphsOf(v)
    if (!parts || v.label.lines.length <= parts.length) continue
    const wider = rewrap(v.label, ctx, uniform - extra(v), parts)
    if (wider && wider.lines.length < v.label.lines.length && wider.width <= uniform - extra(v)) {
      v.label = wider
    }
  }

  const padY = lanes ? geometry.lane.boxPadY : box.padY
  const heightOf = (v) => Math.max(box.minHeight, v.label.height + 2 * padY)
  const tallest = Math.max(box.minHeight, ...boxes.map(heightOf))

  for (const v of flow.nodes) {
    if (v.block || v.vertex?.img || v.vertex?.icon) continue
    if (BOXES.has(v.shape)) {
      v.w = Math.ceil(Math.max(natural(v), uniform))
      // Boxes look tidier at one height, unless a single long label would bloat them all.
      v.h = Math.ceil(Math.max(heightOf(v), Math.min(tallest, grid ? 84 : 64)))
    } else if (v.shape === 'diam') {
      if (v.label.width > 104 && v.label.lines.length === 1) {
        v.label = rewrap(v.label, ctx, Math.max(96, v.label.width * 0.62)) ?? v.label
      }
      Object.assign(v, diamondSize(v.label))
    } else if (EVENTS.has(v.shape)) {
      const d =
        v.label.width === 0
          ? event.diameter
          : Math.ceil(Math.max(60, Math.hypot(v.label.width, v.label.height) + 12))
      v.w = v.h = d
    } else if (SMALL_EVENTS.has(v.shape)) {
      v.w = v.h = event.diameter
    } else if (v.shape === 'cyl') {
      v.w = Math.ceil(Math.max(v.w, uniform))
    } else if (v.shape === 'stadium') {
      const parts = paragraphsOf(v)
      if (parts && v.label.lines.length > parts.length) {
        const wider = rewrap(v.label, ctx, 180, parts)
        if (wider && wider.lines.length < v.label.lines.length) {
          v.w = wider.width + (v.w - v.label.width)
          v.h = wider.height + (v.h - v.label.height)
          v.label = wider
        }
      }
      v.w = Math.ceil(Math.max(v.w, box.minWidth * 0.8))
    }
  }
}

// The grid engine adds a 24px routing gutter to every group's padding. Take it
// back out, so `grid.containerPadding` is the padding readers see.
const GRID_GUTTER = 24

function gridGroup(g, pad) {
  const side = Math.max(0, pad - GRID_GUTTER)
  const top = geometry.group.gridTitleTop
  const next = { ...g, padding: { top, bottom: side, left: side, right: side } }
  if (g.title) {
    // Reserve the title's final position, which sits `pad` in from the edge.
    const shiftIn = g.titlePosition?.match(/left|right/) ? Math.max(0, pad - side) : 0
    next.title = { width: g.title.width + 2 * shiftIn, height: g.title.height }
  }
  return next
}

// Stacked groups of nearly the same width look tidier when their edges line up.
function alignStackedGroups(layout, graph, ctx) {
  const top = graph.groups.filter((g) => g.parent === undefined && layout.groups.has(g.id))
  const columns = new Map()
  for (const g of top) {
    const x = Math.round(layout.groups.get(g.id).x)
    columns.set(x, [...(columns.get(x) ?? []), g.id])
  }
  const grow = new Map()
  for (const ids of columns.values()) {
    const widths = ids.map((id) => layout.groups.get(id).width)
    const widest = Math.max(...widths)
    ids.forEach((id, i) => {
      const diff = widest - widths[i]
      if (diff > 0.5 && diff <= widest * 0.2) grow.set(id, diff / 2)
    })
  }
  if (!grow.size) return layout
  const groups = graph.groups.map((g) => {
    const d = grow.get(g.id)
    if (!d) return g
    return { ...g, padding: { ...g.padding, left: g.padding.left + d, right: g.padding.right + d } }
  })
  return ctx.layout({ ...graph, groups })
}

function seatGridTitles(layout, graph, flow, pad) {
  const groups = new Map(layout.groups)
  for (const g of graph.groups) {
    const box = groups.get(g.id)
    const v = flow.views.get(g.id)
    if (!box?.title || !g.title || !v) continue
    const inset = box.width / 2 - pad - v.label.width / 2
    const side = g.titlePosition?.endsWith('left') ? -1 : g.titlePosition?.endsWith('right') ? 1 : 0
    groups.set(g.id, { ...box, title: { ...box.title, x: box.x + side * Math.max(0, inset) } })
  }
  return { ...layout, groups }
}

const shift = (p, dx, dy) => p && { ...p, x: p.x + dx, y: p.y + dy }

function shiftLayout(layout, dx, dy) {
  const map = (m, fn) => new Map([...m].map(([k, v]) => [k, fn(v)]))
  return {
    ...layout,
    width: layout.width + dx,
    height: layout.height + dy,
    nodes: map(layout.nodes, (n) => shift(n, dx, dy)),
    groups: map(layout.groups, (g) => ({ ...shift(g, dx, dy), title: shift(g.title, dx, dy) })),
    edges: map(layout.edges, (e) => ({
      ...e,
      points: e.points.map((p) => shift(p, dx, dy)),
      ...(e.label ? { label: shift(e.label, dx, dy) } : {}),
    })),
  }
}

// Mermaid's lane header is only as tall as its text. Grow it outward.
function growLaneHeaders(layout, flow) {
  const lanes = [...layout.groups].filter(([id]) => flow.views.get(id)?.parent === undefined)
  if (!lanes.length) return layout
  const sideways = isSideways(layout.direction)
  const pos = sideways ? 'x' : 'y'
  const size = sideways ? 'width' : 'height'
  const textHeight = Math.max(0, ...flow.groups.filter((g) => !g.parent).map((g) => g.label.height))
  const band = Math.max(sideways ? geometry.lane.sideHeader : geometry.lane.header, textHeight + 20)
  const first = lanes[0][1]
  const current = 2 * (first.title[pos] - (first[pos] - first[size] / 2))
  const grow = Math.max(0, band - current + geometry.lane.gap)
  const moved = sideways ? shiftLayout(layout, grow, 0) : shiftLayout(layout, 0, grow)
  for (const [id] of lanes) {
    const g = moved.groups.get(id)
    const start = g[pos] - g[size] / 2 - grow
    moved.groups.set(id, {
      ...g,
      [pos]: g[pos] - grow / 2,
      [size]: g[size] + grow,
      title: { ...g.title, [pos]: start + Math.max(band, current) / 2 },
    })
  }
  return moved
}

function roundEdges(edges) {
  return new Map(
    [...edges].map(([id, e]) => [
      id,
      e.radius === undefined ? { ...e, radius: geometry.edgeRadius } : e,
    ])
  )
}

function layoutFlow(layout, ctx, state) {
  const flow = layout.flow
  expectInternals(flow?.graph && flow.views && typeof ctx.layout === 'function', 'flowchart')
  const lanes = Boolean(layout.lanes)
  const grid = ctx.config.layout === 'grid'
  const gridPadding = state.gridPadding ?? geometry.group.padding
  const sideways = isSideways(layout.direction)

  sizeNodes(flow, ctx, { grid, lanes })
  state.shapes = new Map(flow.nodes.map((v) => [v.id, v.shape]))

  const k = EDGE_FONT_SIZE / FONT_SIZE
  const edgeViews = new Map(flow.edges.map((e) => [e.id, e]))
  for (const e of flow.edges) {
    if (e.label.width === 0) continue
    const scaled = scaleLabel(e.label, k)
    if (scaled === e.label) continue
    e.label = scaled
    e.style = { ...e.style, text: { ...e.style.text, 'font-size': EDGE_FONT_SIZE } }
  }
  for (const g of flow.groups) {
    if (g.label.width > 0) g.label = boldLabel(g.label, ctx)
  }

  const graph = {
    ...flow.graph,
    nodes: flow.graph.nodes.map((n) => {
      const v = flow.views.get(n.id)
      if (!v || (v.w === n.width && v.h === n.height)) return { ...n }
      const next = { ...n, width: v.w, height: v.h }
      if (BOXES.has(v.shape)) next.span = Math.max(0, (sideways ? v.h : v.w) - 24)
      else if (v.shape === 'diam' || EVENTS.has(v.shape)) next.span = (sideways ? v.h : v.w) * 0.5
      return next
    }),
    edges: flow.graph.edges.map((e) => {
      const v = edgeViews.get(e.id)
      return e.label && v ? { ...e, label: labelRoom(v.label) } : { ...e }
    }),
    groups: flow.graph.groups.map((g) => {
      const v = flow.views.get(g.id)
      const next = g.title && v ? { ...g, title: { ...g.title, width: v.label.width } } : { ...g }
      return grid ? gridGroup(next, gridPadding) : next
    }),
  }

  let own = null
  if (lanes && !state.ownLanes) {
    const info = new Map(
      flow.edges.map((e) => [e.id, { twoWay: e.start !== 'none', text: e.edge?.text }])
    )
    const rank = state.laneRowGap ?? geometry.lane.rowGap
    own = layoutLaneGrid({ ...graph, spacing: { ...graph.spacing, rank } }, info)
  }
  const engine = lanes && !state.ownLanes ? (g) => layoutLanes(g, ctx) : ctx.layout
  let laid = { ...(own ?? engine(graph)), flow, lanes: layout.lanes }
  if (grid) {
    laid = { ...laid, ...alignStackedGroups(laid, graph, ctx) }
    laid = seatGridTitles(laid, graph, flow, gridPadding)
  }
  if (lanes && !own) laid = growLaneHeaders(laid, flow)
  return { ...laid, edges: roundEdges(laid.edges) }
}

// ---------------------------------------------------------------- state and ER

function scaleEdges(edges, roomX = 0, roomY = 0) {
  const k = EDGE_FONT_SIZE / FONT_SIZE
  const byId = new Map()
  for (const e of edges) {
    if (e.label.width > 0) e.label = scaleLabel(e.label, k)
    byId.set(e.id, e)
  }
  return (e) => {
    const v = byId.get(e.id)
    return e.label && v ? { ...e, label: labelRoom(v.label, roomX, roomY) } : { ...e }
  }
}

function fitGroupTitles(groups) {
  const byId = new Map(groups.map((g) => [g.id, g]))
  return (g) => {
    const v = byId.get(g.id)
    return g.title && v ? { ...g, title: { ...g.title, width: v.label.width } } : { ...g }
  }
}

function layoutState(layout, ctx) {
  const s = layout.state
  expectInternals(
    s?.graph && s.views && Array.isArray(s.nodes) && typeof ctx.layout === 'function',
    'state'
  )
  const { minWidth, minHeight, padX, padY } = geometry.state
  const plain = s.nodes.filter((v) => v.shape === 'state' && !v.block)
  const natural = (v) => v.label.width + 2 * padX
  const uniform = Math.min(geometry.box.maxUniformWidth, Math.max(minWidth, ...plain.map(natural)))
  for (const v of plain) {
    v.w = Math.ceil(Math.max(natural(v), uniform))
    v.h = Math.ceil(Math.max(minHeight, v.label.height + 2 * padY))
  }
  for (const v of s.nodes) {
    if (v.shape === 'described') v.w = Math.ceil(Math.max(minWidth, v.w + 2 * (padX - 8)))
    if (v.shape === 'note') v.h = Math.ceil(v.label.height + 2 * padY)
  }
  for (const g of s.groups) if (g.label.width > 0) g.label = boldLabel(g.label, ctx)

  const graph = {
    ...s.graph,
    nodes: s.graph.nodes.map((n) => {
      const v = s.views.get(n.id)
      return v?.w ? { ...n, width: v.w, height: v.h } : { ...n }
    }),
    edges: s.graph.edges.map(scaleEdges(s.edges)),
    groups: s.graph.groups.map(fitGroupTitles(s.groups)),
  }
  const laid = ctx.layout(graph)
  // Keep composite titles where Mermaid seated them inside the title strip.
  const groups = new Map(laid.groups)
  for (const g of graph.groups) {
    const before = layout.groups.get(g.id)
    const box = groups.get(g.id)
    if (!g.title || !before?.title || !box?.title) continue
    const offset = before.title.y - (before.y - before.height / 2)
    groups.set(g.id, { ...box, title: { ...box.title, y: box.y - box.height / 2 + offset } })
  }
  // Leaving out `dividers` makes the renderer rebuild them for the new layout.
  return { ...laid, groups, state: { ...s, graph } }
}

function sizeEntity(v, ctx) {
  const { fontSize, padX, padY, headerPad } = geometry.er
  v.label = boldLabel(v.label, ctx)
  const header = Math.ceil(v.label.height + 2 * headerPad)
  const minWidth = Math.max(140, Math.ceil(v.label.width + 36))
  v.header = { at: 0, size: header }
  if (!v.rows.length) {
    v.width = minWidth
    v.height = Math.max(header, 44)
    return
  }
  const k = fontSize / FONT_SIZE
  const rows = v.rows.map((r) => ({
    ...r,
    cells: r.cells.map((c, i) => {
      const scaled = scaleLabel(c, k)
      return i === 2 && c.width > 0 ? boldLabel(scaled, ctx, fontSize) : scaled
    }),
  }))
  const widths = [0, 1, 2, 3].map((i) => {
    const w = Math.max(0, ...rows.map((r) => r.cells[i].width))
    return w > 0 ? Math.ceil(w + 2 * padX) : 0
  })
  const total = widths.reduce((a, b) => a + b, 0)
  if (total < minWidth) widths[1] += minWidth - total
  let x = 0
  v.columns = widths.map((size) => {
    const band = { at: x, size }
    x += size
    return band
  })
  let y = header
  v.rows = rows.map((r) => {
    const size = Math.ceil(Math.max(...r.cells.map((c) => c.height)) + 2 * padY)
    const band = { at: y, size }
    y += size
    return { ...r, band }
  })
  v.width = x
  v.height = y
}

function layoutEr(layout, ctx) {
  const er = layout.er
  expectInternals(er?.graph && Array.isArray(er.entities) && typeof ctx.layout === 'function', 'ER')
  for (const v of er.entities) sizeEntity(v, ctx)
  for (const g of er.groups) if (g.label.width > 0) g.label = boldLabel(g.label, ctx)
  const byId = new Map(er.entities.map((v) => [v.id, v]))
  const across = isSideways(er.graph.direction)
  const graph = {
    ...er.graph,
    nodes: er.graph.nodes.map((n) => {
      const v = byId.get(n.id)
      return v ? { ...n, width: v.width, height: v.height } : { ...n }
    }),
    // Extra room keeps labels clear of the cardinality marks.
    edges: er.graph.edges.map(across ? scaleEdges(er.edges, 56, 0) : scaleEdges(er.edges, 0, 40)),
    groups: er.graph.groups.map(fitGroupTitles(er.groups)),
  }
  const pad = { x: geometry.er.padX, y: geometry.er.padY }
  return { ...ctx.layout(graph), er: { ...er, graph, pad } }
}

// ---------------------------------------------------------------- timeline

function segment(x1, y1, x2, y2, head = true) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const [dx, dy] = [x2 - x1, y2 - y1]
  const [ux, uy] = [dx / len, dy / len]
  const back = head ? 9 : 0
  const half = head ? 4.5 : 0
  return {
    x1,
    y1,
    x2: x2 - ux * back * 0.5,
    y2: y2 - uy * back * 0.5,
    width: 1.5,
    arrow: {
      tip: { x: x2, y: y2 },
      left: { x: x2 - ux * back - uy * half, y: y2 - uy * back + ux * half },
      right: { x: x2 - ux * back + uy * half, y: y2 - uy * back - ux * half },
    },
  }
}

function layoutTimeline(layout, ctx, state) {
  expectInternals(Array.isArray(layout.periods) && Array.isArray(layout.sections), 'timeline')
  if (!layout.periods.length) return layout
  const PAD = 4
  const GAP = 12
  const PAD_X = 14
  const PAD_Y = 11
  const AXIS_TAIL = 24

  // The renderer centers the first line `offset + fontSize` below the box top,
  // where offset is `padding` for headers and `padding / 2` for events.
  const place = (b, x, y, width, height, isEvent) => {
    const offset = (height - b.label.height) / 2 - FONT_SIZE + b.label.lineHeight / 2
    return { ...b, x, y, width, height, padding: isEvent ? offset * 2 : offset }
  }
  const heightOf = (b) => Math.ceil(b.label.height + 2 * PAD_Y)
  const bold = (b) => ({ ...b, label: boldLabel(b.label, ctx) })

  // Five columns only fit the width budget with slightly narrower labels.
  const count = layout.periods.length
  const columnRoom = (WIDTH_BUDGET - 2 * PAD - AXIS_TAIL - GAP * (count - 1)) / count
  const room = columnRoom - 2 * PAD_X
  const narrow = (b) => {
    if (layout.direction !== 'LR' || count > 5 || b.label.width <= room) return b
    const raw = state.timelineText?.get(b.ast)
    let parts
    if (typeof raw === 'string' && LINE_BREAK.test(raw)) {
      parts = splitParagraphs(raw, b.label)
      if (!parts) return b
    }
    return { ...b, label: rewrap(b.label, ctx, room - 6, parts) ?? b.label }
  }
  const periods = layout.periods.map((p) => ({ ...bold(narrow(p)), events: p.events.map(narrow) }))
  const sections = layout.sections.map(bold)
  let title
  let top = PAD
  if (layout.title) {
    const { titleSize } = geometry.timeline
    const text = boldLabel(
      scaleLabel(layout.title.text, titleSize / (FONT_SIZE * 2)),
      ctx,
      titleSize
    )
    title = { ...layout.title, text, width: text.width, height: text.height, y: PAD }
    top += text.height + 20
  }

  const out = { periods: [], sections: [], connectors: [] }
  let axis
  let right
  let bottom

  if (layout.direction === 'LR') {
    const needed =
      Math.max(...periods.flatMap((p) => [p, ...p.events]).map((b) => b.label.width)) + 2 * PAD_X
    const fit = Math.floor(columnRoom)
    const colW = Math.ceil(Math.max(needed, Math.min(190, Math.max(140, fit))))
    const xOf = (i) => PAD + i * (colW + GAP)
    right = xOf(count) - GAP

    let y = top
    if (sections.length) {
      const h = Math.max(...sections.map(heightOf))
      for (const s of sections) {
        const own = periods.filter((p) => p.section === s.section)
        if (!own.length) continue
        const x = xOf(own[0].period)
        const w = xOf(own[own.length - 1].period) + colW - x
        out.sections.push(place(s, x, y, w, h, false))
      }
      y += h + GAP
    }
    const ph = Math.max(...periods.map(heightOf))
    const axisY = y + ph + 22
    const eventsTop = axisY + 22
    bottom = axisY + 10
    for (const p of periods) {
      const x = xOf(p.period)
      let ey = eventsTop
      const events = p.events.map((e) => {
        const h = Math.max(44, heightOf(e))
        const placed = place(e, x, ey, colW, h, true)
        ey += h + 8
        return placed
      })
      out.periods.push({ ...place(p, x, y, colW, ph, false), events })
      const end = events.length ? eventsTop : axisY
      if (events.length) bottom = Math.max(bottom, ey - 8)
      out.connectors.push({
        ...segment(x + colW / 2, y + ph, x + colW / 2, end, false),
        period: p.period,
        slot: p.slot,
      })
    }
    axis = segment(PAD, axisY, right + AXIS_TAIL, axisY)
    right += AXIS_TAIL
  } else {
    const pw = Math.ceil(Math.max(120, ...periods.map((p) => p.label.width + 2 * PAD_X)))
    const ew = Math.ceil(
      Math.max(240, ...periods.flatMap((p) => p.events).map((e) => e.label.width + 2 * PAD_X))
    )
    const axisX = PAD + pw + 24
    const ex = axisX + 24
    right = ex + ew
    let y = top
    const groups = []
    const loose = periods.filter((p) => p.section === undefined)
    if (loose.length) groups.push({ items: loose })
    for (const s of sections)
      groups.push({ s, items: periods.filter((p) => p.section === s.section) })
    for (const { s, items } of groups) {
      if (s) {
        const h = heightOf(s)
        out.sections.push(place(s, PAD, y, right - PAD, h, false))
        y += h + 16
      }
      for (const p of items) {
        let ey = y
        const events = p.events.map((e, k) => {
          const h = Math.max(40, heightOf(e))
          const placed = place(e, ex, ey, ew, h, true)
          out.connectors.push({
            ...segment(k === 0 ? PAD + pw : axisX, ey + h / 2, ex, ey + h / 2, false),
            period: p.period,
            event: k,
            slot: p.slot,
          })
          ey += h + 8
          return placed
        })
        const ph = events.length
          ? Math.max(events[0].height, heightOf(p))
          : Math.max(40, heightOf(p))
        if (!events.length) {
          out.connectors.push({
            ...segment(PAD + pw, y + ph / 2, axisX, y + ph / 2, false),
            period: p.period,
            slot: p.slot,
          })
        }
        out.periods.push({ ...place(p, PAD, y, pw, ph, false), events })
        y = Math.max(y + ph, ey - 8) + 18
      }
      y += 8
    }
    bottom = y + 6
    axis = segment(axisX, top, axisX, bottom)
  }

  if (title) {
    const width = Math.max(right - PAD, title.width)
    title.x = PAD + (width - title.width) / 2
    right = PAD + width
  }
  return {
    ...layout,
    ...out,
    axis,
    ...(title ? { title } : {}),
    bounds: { x: 0, y: 0, width: Math.ceil(right + PAD), height: Math.ceil(bottom + PAD) },
  }
}

// ---------------------------------------------------------------- gantt

function ganttBar(b, layout, bottom, axisY) {
  const text = b.label.text
  if (b.kind === 'vert') {
    const half = (text.width * geometry.gantt.vertSize) / FONT_SIZE / 2
    const x = Math.min(layout.width - half, Math.max(half, b.label.x))
    return { ...b, height: bottom - b.y, radius: 0, label: { ...b.label, x, y: axisY + 22 } }
  }
  if (b.kind === 'milestone') {
    const reach = (b.width * 0.55 * Math.SQRT2) / 2
    const cx = b.pivot?.x ?? b.x + b.width / 2
    const right = cx + reach + 10 + text.width <= layout.width
    const label = right
      ? { ...b.label, side: 'right', anchor: 'start', x: cx + reach + 10 }
      : { ...b.label, side: 'left', anchor: 'end', x: cx - reach - 10 }
    return { ...b, scale: 0.55, radius: 4, label }
  }
  let label = b.label
  if (text.width + 12 <= b.width) {
    label = { ...label, side: 'inside', anchor: 'middle', x: b.x + b.width / 2 }
  } else if (
    b.x + b.width + 10 + text.width <= layout.width - 4 ||
    b.x - 10 - text.width < layout.plot.x
  ) {
    label = { ...label, side: 'right', anchor: 'start', x: b.x + b.width + 10 }
  } else {
    label = { ...label, side: 'left', anchor: 'end', x: b.x - 10 }
  }
  return { ...b, radius: 6, label }
}

function layoutGantt(layout, ctx, state) {
  expectInternals(
    Array.isArray(layout.sections) && Array.isArray(layout.bands) && layout.bounds,
    'gantt'
  )
  if (!layout.bands.length) return layout
  state.ganttLabel = Math.max(
    0,
    ...layout.sections.map((s) => boldWidth(s.text, ctx, layout.sectionFontSize))
  )
  const bands = layout.bands.map((b) => ({ ...b, x: 0, y: b.y - 2, width: layout.width }))
  const first = Math.min(...bands.map((b) => b.y))
  const last = Math.max(...bands.map((b) => b.y + b.height))
  const thin = (axis, labelY) => {
    if (!axis) return axis
    // Mermaid measures ticks at 10px.
    const widest = Math.max(0, ...axis.ticks.map((t) => t.width * (geometry.gantt.tickSize / 10)))
    const spacing = axis.ticks.length > 1 ? Math.abs(axis.ticks[1].x - axis.ticks[0].x) : 1
    const step = Math.max(1, Math.ceil((widest + 16) / spacing))
    return {
      ...axis,
      y1: last,
      y2: first,
      labelY,
      ticks: axis.ticks.filter((_, i) => i % step === 0),
    }
  }
  const axisY = last + 20
  const bars = layout.bars.map((b) => ganttBar(b, layout, last, axisY))
  const top = layout.title || layout.topAxis ? layout.bounds.y : first - 2
  const bottom = Math.max(axisY, ...bars.map((b) => b.label.y)) + 8
  const right = Math.max(
    layout.width,
    ...bars.map((b) => (b.label.anchor === 'start' ? b.label.x + b.label.text.width + 4 : 0))
  )
  return {
    ...layout,
    today: undefined,
    bands,
    excludes: layout.excludes.map((e) => ({ ...e, y: first, height: last - first })),
    bottomAxis: thin(layout.bottomAxis, axisY),
    ...(layout.topAxis ? { topAxis: thin(layout.topAxis, layout.topAxis.labelY) } : {}),
    sections: layout.sections.map((s) => ({ ...s, x: 12, lineHeight: s.lineHeight * 1.25 })),
    bars,
    bounds: { x: 0, y: top, width: Math.ceil(right), height: Math.ceil(bottom - top) },
  }
}

// ---------------------------------------------------------------- block

function layoutBlock(layout, ctx) {
  expectInternals(Array.isArray(layout.blocks) && Array.isArray(layout.edges), 'block')
  const k = EDGE_FONT_SIZE / FONT_SIZE
  const blocks = layout.blocks.map((b) => {
    if (b.shape !== 'composite' || !b.label) return b
    const text = boldLabel(b.label.text, ctx)
    return { ...b, label: { ...b.label, text, width: text.width } }
  })
  const edges = layout.edges.map((e) => {
    if (!e.label) return e
    const text = scaleLabel(e.label.text, k)
    return { ...e, label: { ...e.label, text, ...labelRoom(text) } }
  })
  return layoutBlockGrid({ ...layout, blocks, edges })
}

// ---------------------------------------------------------------- shared title placement

// The x positions where lines cross the band between `top` and `bottom`.
function crossings(lines, top, bottom) {
  const xs = []
  for (const points of lines) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]
      if (Math.max(a.y, b.y) < top || Math.min(a.y, b.y) > bottom) continue
      xs.push([Math.min(a.x, b.x), Math.max(a.x, b.x)])
    }
  }
  return xs
}

// The first candidate position for a group title that no line runs through.
function freeSpot(candidates, width, xs, fallback = candidates[0]) {
  const clear = (x) => xs.every(([x0, x1]) => x1 < x - 10 || x0 > x + width + 10)
  return candidates.find(clear) ?? fallback
}

// ---------------------------------------------------------------- architecture

function layoutArchitecture(layout, ctx, state) {
  const arch = layout.architecture
  expectInternals(arch?.graph && arch.sizes && typeof ctx.layout === 'function', 'architecture')
  const g = geometry.architecture
  const { iconSize } = arch.sizes
  const sizes = {
    ...arch.sizes,
    arrow: g.arrow,
    arrowTip: -2,
    labelGap: g.labelGap,
    labelAt: { x: iconSize / 2, y: iconSize + g.labelGap },
    groupIcon: g.groupIcon,
    groupLabelGap: g.groupLabelGap,
  }
  state.iconSize = iconSize

  const nodes = arch.nodes.map((v) => {
    if (!v.label) return v
    const raw = state.archText?.get(v.id)
    const maxWidth = state.archGrid ? g.grid.cellWidth : g.labelWidth
    const parts = splitParagraphs(raw, v.label)
    const wider = parts
      ? rewrap(v.label, ctx, maxWidth, parts)
      : rewrapStyled(v.label, ctx, maxWidth, raw)
    return wider ? { ...v, label: wider } : v
  })
  const groups = arch.groups.map((v) => {
    if (!v.title) return v
    const icon = state.archIcons?.has(v.id) ? g.groupIcon : 0
    const label = v.label && boldLabel(v.label, ctx)
    const title = {
      width: icon + (label ? (icon ? g.groupLabelGap : 0) + label.width : 0),
      height: Math.max(icon, label?.height ?? 0),
    }
    return { ...v, ...(label ? { label } : {}), title }
  })
  const view = new Map([...nodes, ...groups].map((v) => [v.id, v]))

  const graph = {
    ...arch.graph,
    diagramPadding: 4,
    nodes: arch.graph.nodes.map((n) => {
      const label = view.get(n.id)?.label
      if (n.shape !== 'service') return n
      return {
        ...n,
        width: Math.max(iconSize, g.minWidth, label?.width ?? 0),
        height: iconSize + (label ? 2 * g.labelGap + label.height : 0),
      }
    }),
    groups: arch.graph.groups.map((n) => {
      const title = view.get(n.id)?.title
      return {
        ...n,
        // The engine treats top padding as the whole title band.
        padding: {
          ...g.padding,
          top: title ? g.titleTop + title.height + g.titleGap : g.padding.top,
        },
        ...(title ? { title: { ...title, width: title.width + 2 * g.titleInset } } : {}),
      }
    }),
  }
  let laid
  let edges = arch.edges
  if (state.archGrid) {
    const k = EDGE_FONT_SIZE / FONT_SIZE
    const edgeLabels = new Map(
      arch.edges.filter((e) => e.label).map((e) => [e.id, scaleLabel(e.label, k)])
    )
    const out = layoutArchGrid({
      graph: arch.graph,
      view,
      iconSize,
      spec: { ...state.archGrid, edgeLabels },
    })
    laid = out.laid
    state.tags = out.tags
    state.warnings = out.warnings
    // svg.mjs draws these labels upright.
    edges = arch.edges.map((e) => ({ ...e, label: undefined }))
  } else {
    laid = alignStackedGroups(ctx.layout(graph), graph, ctx)
  }
  const placed = new Map(laid.groups)
  const lines = [...laid.edges.values()].map((e) => e.points)
  for (const v of groups) {
    const box = placed.get(v.id)
    if (!box?.title || !v.title) continue
    const left = box.x - box.width / 2
    const top = box.y - box.height / 2
    const { width, height } = v.title
    const y = top + g.titleTop + height / 2
    const spots = [left + g.titleInset, left + box.width - g.titleInset - width]
    const x =
      state.archTitle === 'top-left'
        ? spots[0]
        : state.archTitle === 'top-right'
          ? spots[1]
          : freeSpot(spots, width, crossings(lines, top, y + height / 2), box.title.x - width / 2)
    // The renderer adds `groupLabelGap` even when a group has no icon.
    const lead = state.archIcons?.has(v.id) ? 0 : g.groupLabelGap
    placed.set(v.id, { ...box, title: { ...box.title, x: x - lead + width / 2, y } })
  }
  return { ...laid, groups: placed, architecture: { ...arch, graph, sizes, nodes, groups, edges } }
}

// ---------------------------------------------------------------- C4

function layoutC4(layout) {
  expectInternals(
    Array.isArray(layout.elements) &&
      Array.isArray(layout.boundaries) &&
      Array.isArray(layout.relations) &&
      layout.bounds,
    'C4'
  )
  const { titleInset, titleDrop } = geometry.c4
  const lines = layout.relations.map((r) => r.points)
  const tags = layout.relations.filter((r) => r.labelBox).map((r) => r.labelBox)
  const boundaries = layout.boundaries.map((b) => {
    const parts = ['label', 'type', 'descr'].filter((k) => b[k])
    if (!parts.length) return b
    const width = Math.max(...parts.map((k) => b[k].width))
    const { x, y } = b.box
    const bottom = y + b.head + titleDrop
    const xs = crossings(lines, y, bottom)
    for (const t of tags) if (t.y < bottom && t.y + t.height > y) xs.push([t.x, t.x + t.width])
    const left = x + titleInset
    const right = x + b.box.width - titleInset - width
    const middle = x + (b.box.width - width) / 2
    const at = freeSpot([left, right, middle], width, xs, middle)
    const next = { ...b }
    for (const k of parts) {
      const slack = width - b[k].width
      const offset = at === left ? 0 : at === right ? slack : slack / 2
      next[k] = { ...b[k], x: at + offset, y: b[k].y + titleDrop }
    }
    return next
  })
  return { ...layout, boundaries }
}

const rounded = (layout) => ({ ...layout, edges: roundEdges(layout.edges) })

const adjusters = {
  flowchart: layoutFlow,
  state: (layout, ctx) => rounded(layoutState(layout, ctx)),
  er: (layout, ctx) => rounded(layoutEr(layout, ctx)),
  timeline: layoutTimeline,
  gantt: layoutGantt,
  block: layoutBlock,
  architecture: layoutArchitecture,
  c4: layoutC4,
  // Sequence diagrams keep Mermaid's layout.
  sequence: (layout) => layout,
}

export const layoutPlugin = {
  kind: 'extension',
  id: 'lopez-coll-house-layout',
  postLayout(laidOut, ctx) {
    const state = active ?? {}
    state.adjusted = true
    if (laidOut.units !== 'px' || !laidOut.layout) return laidOut
    expectInternals(Object.hasOwn(adjusters, laidOut.diagram), `"${laidOut.diagram}"`)
    return { ...laidOut, layout: adjusters[laidOut.diagram](laidOut.layout, ctx, state) }
  },
}
