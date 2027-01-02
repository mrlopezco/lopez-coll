// Swimlane layout for cases lane-grid.mjs does not cover, such as `swimlane LR`
// and nested groups. Mermaid's default puts one node per row
// in each lane, so a correction step that loops back lands at the very bottom.
// Here loops are cut where the flow returns, and side branches share a row.

import { swimlaneInLayers } from '@mermaid-js/core/layout/swimlane'

function laneResolver(graph) {
  const parent = new Map(graph.groups.map((g) => [g.id, g.parent]))
  const lane = new Map()
  for (const n of graph.nodes) {
    let id = n.parent
    while (id !== undefined && parent.get(id) !== undefined) id = parent.get(id)
    lane.set(n.id, id ?? '')
  }
  return (id) => lane.get(id)
}

// Marks the edges that close a loop, following the author's edge order.
function forwardEdges(ids, edges) {
  const out = new Map(ids.map((id) => [id, []]))
  const indegree = new Map(ids.map((id) => [id, 0]))
  for (const e of edges) {
    out.get(e.source).push(e)
    indegree.set(e.target, indegree.get(e.target) + 1)
  }
  const seen = new Map()
  const back = new Set()
  const visit = (id) => {
    seen.set(id, 1)
    for (const e of out.get(id)) {
      if (!seen.has(e.target)) visit(e.target)
      else if (seen.get(e.target) === 1) back.add(e)
    }
    seen.set(id, 2)
  }
  for (const id of ids) if (!indegree.get(id) && !seen.has(id)) visit(id)
  for (const id of ids) if (!seen.has(id)) visit(id)
  return { forward: edges.filter((e) => !back.has(e)), back }
}

function laneRanks(graph) {
  const ids = graph.nodes.map((n) => n.id)
  const known = new Set(ids)
  if (graph.edges.some((e) => !known.has(e.source) || !known.has(e.target))) return null
  const edges = graph.edges.filter((e) => e.source !== e.target)
  const laneOf = laneResolver(graph)
  const { forward, back } = forwardEdges(ids, edges)

  const preds = new Map(ids.map((id) => [id, []]))
  const succs = new Map(ids.map((id) => [id, []]))
  for (const e of forward) {
    preds.get(e.target).push(e.source)
    succs.get(e.source).push(e.target)
  }
  const shape = new Map(graph.nodes.map((n) => [n.id, n.shape]))
  const loops = new Set([...back].map((e) => e.source))
  // A detour that only leads back, such as "fix errors", sits beside the step it serves.
  const detour = new Set(
    ids.filter((id) => {
      const [p, ...more] = preds.get(id)
      return (
        p !== undefined &&
        !more.length &&
        !succs.get(id).length &&
        loops.has(id) &&
        shape.get(p) !== 'diam' &&
        laneOf(p) === laneOf(id) &&
        succs.get(p).length > 1 &&
        succs.get(p).every((s) => laneOf(s) === laneOf(p))
      )
    })
  )
  const step = (a, b) => (laneOf(a) === laneOf(b) && !detour.has(b) ? 1 : 0)

  // Longest path from the sources.
  const rank = new Map()
  const order = []
  const left = new Map(ids.map((id) => [id, preds.get(id).length]))
  const queue = ids.filter((id) => !left.get(id))
  while (queue.length) {
    const id = queue.shift()
    order.push(id)
    rank.set(id, Math.max(0, ...preds.get(id).map((p) => rank.get(p) + step(p, id))))
    for (const s of succs.get(id)) {
      left.set(s, left.get(s) - 1)
      if (!left.get(s)) queue.push(s)
    }
  }

  // A handoff that would share a row with another node of its lane moves down.
  const taken = new Map()
  const key = (id, r) => `${laneOf(id)}\u0000${r}`
  for (const id of order) {
    const ps = preds.get(id)
    let r = Math.max(0, ...ps.map((p) => rank.get(p) + step(p, id)))
    const handoff = ps.some((p) => rank.get(p) === r && laneOf(p) !== laneOf(id))
    while (handoff && taken.has(key(id, r))) r++
    rank.set(id, r)
    taken.set(key(id, r), id)
  }

  // Pull late starting points down next to where they join.
  for (const id of [...order].reverse()) {
    const ss = succs.get(id)
    if (preds.get(id).length || !ss.length) continue
    const r = Math.min(...ss.map((s) => rank.get(s) - step(id, s)))
    if (r > rank.get(id) && !taken.has(key(id, r))) {
      taken.delete(key(id, rank.get(id)))
      rank.set(id, r)
      taken.set(key(id, r), id)
    }
  }

  // Close gaps left by the moves above.
  const used = [...new Set(rank.values())].sort((a, b) => a - b)
  const ranks = {}
  for (const id of ids) ranks[id] = used.indexOf(rank.get(id))
  const cells = ids.map((id) => key(id, rank.get(id)))
  return { ranks, shared: new Set(cells).size < cells.length }
}

// ---------------------------------------------------------------- labels

const overlap = (a, b, gap = 0) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap &&
  Math.abs(a.y - b.y) < (a.height + b.height) / 2 + gap

function segments(points) {
  const list = []
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y)
    if (len > 0.5) list.push({ a, b, len, flat: Math.abs(b.y - a.y) < 0.5 })
  }
  return list
}

const bounds = ({ a, b }) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
})

// Places each label on its own route, near the source when there is room.
function placeLabels(graph, model) {
  const nodes = [...model.nodes.values()]
  const routes = new Map([...model.edges].map(([id, e]) => [id, segments(e.points)]))
  const placed = []
  const edges = new Map(model.edges)
  for (const e of graph.edges) {
    const route = model.edges.get(e.id)
    const segs = routes.get(e.id)
    if (!e.label || !route || !segs?.length) continue
    const { width, height } = e.label
    let best = null
    let travelled = 0
    for (const s of segs) {
      const along = s.flat ? width : height
      const room = s.len - along
      const stops = room > 0 ? [0.5, 0.3, 0.7, 0.15, 0.85] : [0.5]
      for (const t of stops) {
        const d = room > 0 ? along / 2 + room * t : s.len / 2
        const k = d / s.len
        const box = {
          x: s.a.x + (s.b.x - s.a.x) * k,
          y: s.a.y + (s.b.y - s.a.y) * k,
          width,
          height,
        }
        let cost = (travelled + d) * 0.3 + Math.abs(t - 0.5) * 40
        if (room < 16) cost += 200 + (16 - room) * 10
        for (const n of nodes) if (overlap(box, n, 4)) cost += 1000
        for (const p of placed) if (overlap(box, p, 4)) cost += 1000
        for (const [id, other] of routes) {
          if (id !== e.id && other.some((o) => overlap(box, bounds(o), 2))) cost += 400
        }
        if (!best || cost < best.cost) best = { cost, box }
      }
      travelled += s.len
    }
    placed.push(best.box)
    edges.set(e.id, { ...route, label: { x: best.box.x, y: best.box.y } })
  }
  return { ...model, edges }
}

export function layoutLanes(graph, ctx) {
  const plan = laneRanks(graph)
  if (!plan) return ctx.layout(graph)

  // Keep enough room between rows for the labels that sit there.
  const sideways = graph.direction === 'LR' || graph.direction === 'RL'
  let gap = graph.spacing.rank
  let node = plan.shared ? Math.max(graph.spacing.node, 28) : graph.spacing.node
  for (const e of graph.edges) {
    if (!e.label) continue
    const along = sideways ? Math.min(e.label.width, 90) : e.label.height
    const across = sideways ? e.label.height : Math.min(e.label.width, 90)
    // The engine keeps twice the node spacing between nodes of neighbouring lanes.
    if (plan.ranks[e.source] === plan.ranks[e.target]) node = Math.max(node, (across + 24) / 2)
    else gap = Math.max(gap, along + 32)
  }
  const bare = {
    ...graph,
    spacing: { ...graph.spacing, rank: gap, node },
    edges: graph.edges.map((e) => ({ ...e, label: undefined })),
  }
  try {
    return placeLabels(graph, swimlaneInLayers(bare, plan.ranks, ctx))
  } catch {
    return ctx.layout(graph)
  }
}
