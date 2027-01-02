// House-style enforcement. Checks run on Mermaid's parsed model and syntax tree,
// so ordinary label text such as "style" or "#123" is never mistaken for styling.

import { preprocess } from '@mermaid-js/core/preprocess'
import { readArchGrid } from './arch-grid.mjs'
import {
  DiagramError,
  classKey,
  classNames,
  edgeKinds,
  ganttTags,
  isClass,
  normalizeClasses,
} from './classes.mjs'
import { hasIcon, iconNames } from './icons.mjs'
import { hasLogo, logoNames } from './logos.mjs'

const diagramTypes = {
  'flowchart-v2': 'flowchart',
  swimlane: 'swimlane',
  sequence: 'sequence',
  stateDiagram: 'state',
  er: 'er',
  timeline: 'timeline',
  gantt: 'gantt',
  block: 'block',
  architecture: 'architecture',
  c4: 'c4',
}

export const SUPPORTED_TYPES =
  'swimlane, flowchart, sequenceDiagram, stateDiagram, erDiagram, timeline, gantt, block, architecture, C4Container'

const STYLE_HINT =
  'Diagram styling comes from the shared house style. Use a semantic class such as :::custom instead.'

const lineAt = (source, offset) => source.slice(0, offset).split('\n').length

export function resolveType(detected) {
  if (Object.hasOwn(diagramTypes, detected)) return diagramTypes[detected]
  if (detected === 'flowchart-elk') {
    throw new DiagramError('Use "flowchart" instead of "flowchart-elk".')
  }
  throw new DiagramError(
    `Unsupported diagram type "${detected}". Supported types: ${SUPPORTED_TYPES}.`
  )
}

// ---------------------------------------------------------------- config

const range = (min, max) => (v) =>
  typeof v === 'number' && v >= min && v <= max ? null : `a number from ${min} to ${max}`
const oneOf =
  (...values) =>
  (v) =>
    values.includes(v) ? null : `one of ${values.map(String).join(', ')}`
const bool = oneOf(true, false)
const integer = (min, max) => (v) =>
  Number.isInteger(v) && v >= min && v <= max ? null : `a whole number from ${min} to ${max}`
const text = (v) => (typeof v === 'string' && v.trim() ? null : 'a text value')
const tickInterval = (v) =>
  typeof v === 'string' && /^[1-9]\d*(millisecond|second|minute|hour|day|week|month)$/.test(v)
    ? null
    : 'an interval such as 1week or 2month'
const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

const horizontalAlign = oneOf('left', 'center', 'right')
const verticalAlign = oneOf('top', 'center', 'bottom')
const cell = (v) => (Number.isSafeInteger(v) ? null : 'a whole number')
const placementRules = { row: cell, column: cell, horizontalAlign, verticalAlign }

const gridRules = {
  layout: oneOf('grid'),
  grid: {
    // checkPlacements() validates the entries.
    placements: (v) => (isMap(v) ? null : 'a map of node ids to { row, column }'),
    columns: integer(0, 12),
    rowGap: range(10, 200),
    columnGap: range(10, 240),
    cellGap: range(4, 100),
    containerPadding: range(8, 60),
    titleGap: range(0, 60),
    horizontalAlign,
    verticalAlign,
    curve: oneOf('rounded', 'linear'),
    edgeCornerRadius: range(0, 24),
    lineHops: oneOf('arc', 'gap', true, false),
  },
}

const flowRules = {
  nodeSpacing: range(16, 120),
  rankSpacing: range(24, 160),
  wrappingWidth: range(80, 280),
}

const titlePosition = oneOf('top-left', 'top-center', 'top-right', 'auto')

const configRules = {
  flowchart: {
    ...gridRules,
    groupTitlePosition: titlePosition,
    flowchart: { ...flowRules, groupTitlePosition: titlePosition, inheritDir: bool },
  },
  swimlane: {
    flowchart: flowRules,
    swimlane: {
      ignoreCrossLaneEdges: bool,
      optimizeRanksByCrossings: bool,
      automaticLaneOrdering: bool,
    },
  },
  state: {
    ...gridRules,
    state: flowRules,
  },
  er: {
    ...gridRules,
    er: {
      nodeSpacing: range(20, 200),
      rankSpacing: range(40, 200),
      wrappingWidth: flowRules.wrappingWidth,
    },
  },
  sequence: {
    wrap: bool,
    sequence: {
      wrap: bool,
      mirrorActors: bool,
      showSequenceNumbers: bool,
      hideUnusedParticipants: bool,
      actorMargin: range(16, 160),
      width: range(90, 240),
    },
  },
  timeline: { timeline: { disableMulticolor: bool } },
  block: {},
  architecture: {
    architecture: { iconSize: range(48, 96) },
    layout: gridRules.layout,
    groupTitlePosition: oneOf('top-left', 'top-right'),
    grid: {
      placements: gridRules.grid.placements,
      columns: gridRules.grid.columns,
      rowGap: gridRules.grid.rowGap,
      columnGap: gridRules.grid.columnGap,
    },
  },
  c4: {
    c4: {
      width: range(140, 280),
      c4ShapeMargin: range(16, 60),
      c4ShapeInRow: integer(1, 6),
      c4BoundaryInRow: integer(1, 4),
    },
  },
  gantt: {
    gantt: {
      displayMode: oneOf('compact'),
      axisFormat: text,
      tickInterval,
      topAxis: bool,
      weekday: oneOf(...weekdays),
    },
  },
}

function isMap(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

const listRules = (rules, prefix = '') =>
  Object.entries(rules).flatMap(([key, rule]) =>
    isMap(rule) ? listRules(rule, `${prefix}${key}.`) : [`${prefix}${key}`]
  )

const STYLE_KEY = /theme|look|dark|font|css|colou?r|fill|stroke|curve|style/i

function rejectKey(path, type) {
  const allowed = listRules(configRules[type]).join(', ')
  if (type === 'swimlane' && (path === 'layout' || path === 'grid')) {
    throw new DiagramError(
      'Grid layout is not supported in swimlane diagrams. Remove the layout setting.'
    )
  }
  if (STYLE_KEY.test(path)) {
    throw new DiagramError(`Config setting "${path}" is not allowed. ${STYLE_HINT}`)
  }
  throw new DiagramError(
    allowed
      ? `Config setting "${path}" is not allowed. Allowed settings for this diagram type: ${allowed}.`
      : `Config setting "${path}" is not allowed. This diagram type takes no settings.`
  )
}

function checkRules(config, rules, type, prefix = '', reject = rejectKey) {
  for (const [key, value] of Object.entries(config)) {
    const path = `${prefix}${key}`
    const rule = Object.hasOwn(rules, key) ? rules[key] : undefined
    if (!rule) reject(path, type)
    if (isMap(rule)) {
      if (!isMap(value))
        throw new DiagramError(`Config setting "${path}" must be a map of settings.`)
      checkRules(value, rule, type, `${path}.`)
    } else {
      const expected = rule(value)
      if (expected) {
        throw new DiagramError(
          `Config setting "${path}" must be ${expected}, got ${JSON.stringify(value)}.`
        )
      }
    }
  }
}

function rejectPlacementKey(path) {
  throw new DiagramError(
    `Config setting "${path}" is not allowed. A placement takes ${Object.keys(placementRules).join(', ')}.`
  )
}

// Each entry is one placement, or a list when the id occurs more than once.
function checkPlacements(placements, type) {
  for (const [id, value] of Object.entries(placements)) {
    const list = Array.isArray(value) ? value : [value]
    list.forEach((entry, i) => {
      const path = `grid.placements.${id}${Array.isArray(value) ? `[${i}]` : ''}`
      if (!isMap(entry)) {
        throw new DiagramError(
          `Config setting "${path}" must be a placement such as { row: 1, column: 2 }, got ${JSON.stringify(entry)}.`
        )
      }
      checkRules(entry, placementRules, type, `${path}.`, rejectPlacementKey)
    })
  }
}

export function checkConfig(config, warnings, type) {
  for (const w of warnings) {
    if (w.code === 'CONFIG_SECURE_KEY') rejectKey(w.path ?? 'unknown', type)
  }
  checkRules(config ?? {}, configRules[type], type)
  if (config?.grid && config.layout !== 'grid') {
    throw new DiagramError('Grid settings need "layout: grid" in the same config block.')
  }
  if (config?.grid?.placements) checkPlacements(config.grid.placements, type)
}

const FRONT_MATTER_KEYS = ['title', 'config', 'displayMode']

// Mermaid silently ignores unknown front matter keys, so check them here.
export function checkFrontMatter(source) {
  for (const key of Object.keys(preprocess(source).frontMatter?.data ?? {})) {
    if (!FRONT_MATTER_KEYS.includes(key)) {
      throw new DiagramError(
        `Unknown front matter key "${key}". Use "title" or "config". Legend wording goes in a "%% legend <class>: <text>" comment inside the diagram.`
      )
    }
  }
}

// ---------------------------------------------------------------- model

function* walk(node) {
  if (!node) return
  yield node
  for (const child of node.children ?? []) yield* walk(child)
}

const STYLE_STATEMENTS = new Map([
  ['ClassDef', 'classDef'],
  ['Style', 'style'],
  ['LinkStyle', 'linkStyle'],
])

const GRID_KEYS = Object.keys(placementRules)
const NODE_KEYS = ['shape', 'label', 'labelType', ...GRID_KEYS]
const GROUP_KEYS = ['view', 'titlePosition', ...GRID_KEYS]
// Mermaid checks row and column itself but silently drops an unknown alignment.
const METADATA_RULES = { horizontalAlign, verticalAlign }

function checkMetadata(metadata, allowed, where, grid) {
  for (const [key, value] of Object.entries(metadata ?? {})) {
    if (!allowed.includes(key)) {
      const glued = /^(\w+):(\S+)$/.exec(key)
      if (glued && allowed.includes(glued[1])) {
        throw new DiagramError(
          `${where}: add a space after the colon in "@{ ${glued[1]}: ${glued[2]} }".`
        )
      }
      throw new DiagramError(
        `${where}: "@{ ${key} }" is not supported. Supported keys: ${allowed.join(', ')}.`
      )
    }
    if (GRID_KEYS.includes(key) && !grid) {
      throw new DiagramError(
        `${where}: "@{ ${key} }" needs "layout: grid" in the diagram's config.`
      )
    }
    const expected = METADATA_RULES[key]?.(value)
    if (expected) {
      throw new DiagramError(
        `${where}: "@{ ${key} }" must be ${expected}, got ${JSON.stringify(value)}.`
      )
    }
  }
}

const noLinks = (line) => {
  throw new DiagramError('"click" links and callbacks are not supported in blog diagrams.', line)
}

const noStyle = (keyword, line) => {
  throw new DiagramError(`"${keyword}" is not allowed. ${STYLE_HINT}`, line)
}

const noEdgeStyle = (id, line) => {
  throw new DiagramError(`Edge "${id}": per-edge styling is not allowed. ${STYLE_HINT}`, line)
}

const nothingToDraw = (what) => {
  throw new DiagramError(`The diagram is empty. Add ${what}.`)
}

function inspectFlow({ model, nodes, source, config, add, edges, line }) {
  const grid = config?.layout === 'grid'
  if (model.classes.length || model.defaultStyle?.length) {
    throw new DiagramError(`Custom styles are not allowed. ${STYLE_HINT}`)
  }
  if (model.links.length || model.callbacks.length || model.tooltips.length) {
    const at = (model.links[0] ?? model.callbacks[0])?.range
    noLinks(at && lineAt(source, at.start))
  }
  if (!model.vertices.length && !model.subgraphs.length) nothingToDraw('at least one node')

  const groups = new Set(model.subgraphs.map((g) => g.id))
  const shadow = new Map()
  for (const v of model.vertices) {
    if (v.styles.length) noStyle('style')
    if (Object.keys(v.props ?? {}).length) {
      throw new DiagramError(`Node "${v.id}": node properties are not supported.`)
    }
    if (groups.has(v.id)) {
      if (Object.keys(v.metadata ?? {}).length) {
        throw new DiagramError(
          `Group "${v.id}": "@{ }" settings written before the subgraph have no effect. Move them below its "end".`
        )
      }
      shadow.set(v.id, v.classes ?? [])
      continue
    }
    checkMetadata(v.metadata, NODE_KEYS, `Node "${v.id}"`, grid)
    add(v.id, v.classes)
  }
  for (const g of model.subgraphs) {
    checkMetadata(g.metadata, GROUP_KEYS, `Group "${g.id}"`, grid)
    add(g.id, [...(g.classes ?? []), ...(shadow.get(g.id) ?? [])], 'Group')
  }
  // Every edge setting is styling, and Mermaid drops the ones it doesn't know.
  const edgeIds = new Set(model.edges.filter((e) => e.isUserDefinedId).map((e) => e.id))
  const styled = nodes.find((n) => n.type === 'Node' && n.dataRange && edgeIds.has(n.name))
  if (styled) noEdgeStyle(styled.name, line(styled))
  for (const e of model.edges) {
    if (e.classes.length) {
      throw new DiagramError(`Edge "${e.id}": classes apply to nodes and groups only.`)
    }
    if (e.style?.length || e.interpolate || e.animate || e.animation || e.step) {
      noEdgeStyle(e.id)
    }
    if (e.stroke === 'normal') edges.add('solid')
    if (e.stroke === 'dotted' || e.stroke === 'thick') edges.add(e.stroke)
  }
}

// Mermaid applies `:::class` only in top-level transitions. Elsewhere it ignores
// the class or reads it as part of the state's name.
function checkInlineStateClasses({ model, nodes, source, line }) {
  const applied = new Map(model.states.map((s) => [s.id, s.classes]))
  for (const n of nodes) {
    if (n.type !== 'State' && n.type !== 'Composite') continue
    const after = source.slice(n.nameRange.end, n.range.end)
    const written = n.className ?? /:::(\S+)/.exec(n.name)?.[1] ?? /^:::([^\s{]+)/.exec(after)?.[1]
    if (!written) continue
    const id = n.name.split(':::')[0]
    if (applied.get(id)?.includes(written)) continue
    normalizeClasses([written], `State "${id}"`, line(n))
    throw new DiagramError(
      `"${id}:::${written}" has no effect here. Write "class ${id} ${written}" on its own line at the end of the diagram.`,
      line(n)
    )
  }
}

function inspectState(ctx) {
  const { model, add, edges } = ctx
  if (model.classes.length) noStyle('classDef')
  if (model.links.length) noLinks()
  if (!model.states.length) nothingToDraw('at least one state')
  for (const s of model.states) {
    if (s.styles.length) noStyle('style')
    if (s.classes.length && s.kind !== 'plain' && s.kind !== 'composite') {
      throw new DiagramError(`State "${s.id}": classes apply only to regular and composite states.`)
    }
    add(s.id, s.classes, 'State')
  }
  checkInlineStateClasses(ctx)
  if (model.transitions.length) edges.add('solid')
}

function inspectEr({ model, add, edges }) {
  if (model.classes.length) noStyle('classDef')
  const items = [...model.entities, ...model.subgraphs]
  if (!items.length) nothingToDraw('at least one entity')
  for (const e of items) {
    if (e.styles.length) noStyle('style')
    add(e.name, e.classes, 'Entity')
  }
  for (const r of model.relationships) edges.add(r.identifying ? 'solid' : 'dotted')
}

function inspectGantt({ model, source, elements }) {
  if (model.todayMarker && model.todayMarker !== 'off') {
    throw new DiagramError(`"todayMarker" styling is not allowed. ${STYLE_HINT}`)
  }
  if (model.clicks.length) noLinks(lineAt(source, model.clicks[0].range.start))
  // Text in [brackets] is literal.
  const format = (model.dateFormat ?? '').replace(/\[[^\]]*\]/g, '')
  if (model.dateFormat && !/Y/.test(format) && !/^[Xx]$/.test(model.dateFormat)) {
    throw new DiagramError(
      `dateFormat "${model.dateFormat}" has no year. Use a full date such as "dateFormat YYYY-MM-DD".`
    )
  }
  if (model.tasks.every((t) => t.tags.includes('vert'))) nothingToDraw('at least one task')
  const tags = new Set(model.tasks.flatMap((t) => t.tags))
  for (const tag of Object.keys(ganttTags)) {
    if (tags.has(tag)) elements.push({ id: tag, classes: [tag], raw: [tag] })
  }
}

function inspectTimeline({ model }) {
  if (!model.periods.length) nothingToDraw('at least one period, such as "Q1 : First event"')
}

const MENU_STATEMENTS = ['Links', 'Link', 'Properties', 'Details']

function inspectSequenceModel({ model, nodes, edges, line }) {
  const menu = nodes.find((n) => MENU_STATEMENTS.includes(n.type))
  const linked = menu?.participant ?? model.participants.find((p) => p.links || p.properties)?.id
  if (linked !== undefined) {
    throw new DiagramError(
      `Participant "${linked}": links and properties are not supported.`,
      menu && line(menu)
    )
  }
  if (!model.participants.length) nothingToDraw('at least one message')
  for (const s of sequenceStatements(model.statements)) {
    if (s.kind === 'message') edges.add(s.arrow.includes('dotted') ? 'dotted' : 'solid')
  }
}

function* blockTree(blocks) {
  for (const b of blocks) {
    yield b
    yield* blockTree(b.children ?? [])
  }
}

// Shapes the house layout can stretch to fill a cell.
const BLOCK_SHAPES = new Set(['na', 'square', 'round', 'stadium', 'subroutine', 'cylinder'])

function inspectBlock({ model, nodes, add, edges, line }) {
  if (model.classDefs.length) noStyle('classDef')
  const blocks = [...blockTree(model.blocks)].filter((b) => b.type !== 'space')
  if (!blocks.length) nothingToDraw('at least one block')
  const applied = new Map(blocks.map((b) => [b.id, b.classes]))
  for (const b of blocks) {
    if (b.styles.length) noStyle('style')
    const group = b.type === 'composite'
    if (!group && !BLOCK_SHAPES.has(b.type)) {
      throw new DiagramError(
        `Block "${b.id}": this shape is not supported. Use ["text"], ("text"), (["text"]), [["text"]], or [("text")].`
      )
    }
    add(b.id, b.classes, group ? 'Group' : 'Block')
  }
  for (const n of nodes) {
    if (n.type !== 'Class') continue
    normalizeClasses([n.className], 'class statement', line(n))
    for (const { name } of n.targets) {
      if (!applied.get(name)?.includes(n.className)) {
        throw new DiagramError(
          `"class ${name} ${n.className}" has no effect. Define "${name}" before this line and check the spelling.`,
          line(n)
        )
      }
    }
  }
  for (const e of model.edges) {
    if (e.start === e.end) {
      throw new DiagramError(
        `Block "${e.start}": an arrow from a block to itself is not supported.`
      )
    }
    if (e.thickness === 'thick') edges.add('thick')
    else edges.add(e.pattern === 'dotted' ? 'dotted' : 'solid')
  }
}

// Architecture diagrams have no class syntax, so classes come from comments:
// `%% class a,b erp`.
function inspectArchitecture({ model, source, config, add, edges }) {
  const items = [...model.groups, ...model.services]
  if (!model.services.length) nothingToDraw('at least one service')
  for (const item of items) {
    if (item.icon !== undefined && !hasIcon(item.icon) && !hasLogo(item.icon)) {
      throw new DiagramError(
        `"${item.id}": unknown icon "${item.icon}". Use one of: ${iconNames.join(', ')}. ` +
          `Or use a product logo: ${logoNames().join(', ')}.`
      )
    }
  }
  const assigned = new Map(items.map((item) => [item.id, []]))
  source.split('\n').forEach((raw, i) => {
    const m = /^\s*%%\s*class(?![\w-])(.*)$/.exec(raw)
    if (!m) return
    const entry = /^\s+([\w-]+(?:\s*,\s*[\w-]+)*)\s+(\S+)$/.exec(m[1].trimEnd())
    if (!entry) {
      throw new DiagramError('Invalid class comment. Write "%% class <id>,<id> <class>".', i + 1)
    }
    const list = normalizeClasses(
      entry[2].split('+'),
      'class comment',
      i + 1,
      (parts) => `join classes with a plus sign, for example "${parts.join('+')}".`
    )
    for (const id of entry[1].split(/\s*,\s*/)) {
      if (!assigned.has(id)) {
        throw new DiagramError(`"%% class": no service or group is called "${id}".`, i + 1)
      }
      assigned.get(id).push(...list)
    }
  })
  for (const g of model.groups) add(g.astId, assigned.get(g.id), 'Group')
  for (const s of model.services) add(s.astId, assigned.get(s.id), 'Service')
  readArchGrid(config ?? {}, model)
  if (model.edges.length) edges.add('solid')
}

const C4_STYLE_FIELDS = [
  'bgColor',
  'fontColor',
  'borderColor',
  'textColor',
  'lineColor',
  'shadowing',
  'shape',
  'sprite',
  'legendText',
  'legendSprite',
]

function checkC4Fields(item, where) {
  if (item.link) throw new DiagramError(`${where}: links are not supported in blog diagrams.`)
  const styled = C4_STYLE_FIELDS.find((k) => item[k])
  if (styled) {
    throw new DiagramError(
      `${where}: "$${styled}" is not allowed. Diagram styling comes from the shared house style. Use $tags="custom" instead.`
    )
  }
  if (item.extra?.length) {
    throw new DiagramError(`${where}: "$${item.extra[0].name}" is not supported.`)
  }
}

const c4Tags = (item, where) =>
  normalizeClasses(
    (item.tags ?? '')
      .split(/[,+]/)
      .map((t) => t.trim())
      .filter(Boolean),
    where
  )

// C4 carries its classes in `$tags`.
function inspectC4({ model, nodes, add, edges, line }) {
  const styled = nodes.find((n) => n.type === 'Style' && n.macro !== 'UpdateLayoutConfig')
  if (styled) noStyle(styled.macro ?? 'UpdateElementStyle', line(styled))
  if (!model.elements.length) nothingToDraw('at least one element')
  const ids = new Set()
  for (const [kind, items] of [
    ['Boundary', model.boundaries],
    ['Element', model.elements],
  ]) {
    for (const item of items) {
      const where = `${kind} "${item.alias}"`
      if (ids.has(item.alias)) throw new DiagramError(`${where}: this alias is used twice.`)
      ids.add(item.alias)
      checkC4Fields(item, where)
      add(item.alias, c4Tags(item, where), kind)
    }
  }
  for (const r of model.relations) {
    const where = `Relation "${r.from} -> ${r.to}"`
    checkC4Fields(r, where)
    if (r.tags) throw new DiagramError(`${where}: tags apply to elements and boundaries only.`)
    for (const end of [r.from, r.to]) {
      if (!ids.has(end)) throw new DiagramError(`${where}: no element is called "${end}".`)
    }
    edges.add('solid')
  }
}

const inspectors = {
  block: inspectBlock,
  architecture: inspectArchitecture,
  c4: inspectC4,
  flowchart: inspectFlow,
  swimlane: inspectFlow,
  state: inspectState,
  er: inspectEr,
  gantt: inspectGantt,
  timeline: inspectTimeline,
  sequence: inspectSequenceModel,
}

// Splits the refs of a `class` statement. ER statements may list several
// classes, `class A,B erp,custom`, so the count comes from the source text.
function splitClassRefs(type, refs, statement) {
  let count = 1
  if (type === 'er') {
    const ids = /^\s*class\s+([^\s,]+(?:\s*,\s*[^\s,]+)*)\s/.exec(statement)?.[1]
    if (ids) count = refs.length - ids.split(',').length
  }
  if (count < 1 || count >= refs.length) count = 1
  return { ids: refs.slice(0, -count), names: refs.slice(-count) }
}

// Returns the styled elements of a diagram: [{ id, classes }] in source order,
// plus the edge kinds it draws.
export function inspectModel({ type, source, parse, config }) {
  const { model, ast } = parse
  const nodes = [...walk(ast)]
  const line = (n) => lineAt(source, n.range.start)

  for (const n of nodes) {
    const keyword = STYLE_STATEMENTS.get(n.type)
    if (keyword && type !== 'c4') noStyle(keyword, line(n))
  }
  if (parse.embeds?.length) {
    throw new DiagramError('Embedded diagrams are not supported. Use separate diagram blocks.')
  }

  const elements = []
  const edges = new Set()
  const add = (id, list, kind = 'Node') => {
    const normalized = normalizeClasses(list ?? [], `${kind} "${id}"`)
    elements.push({ id, classes: normalized, raw: list ?? [] })
  }
  inspectors[type]({ model, nodes, source, config, add, elements, edges, line })

  // Mermaid ignores a `class` statement for an id it has not seen yet.
  const byId = new Map(elements.map((e) => [e.id, e]))
  for (const n of nodes) {
    if (n.type !== 'Class' || !n.refs?.length) continue
    const refs = n.refs.map((r) => r.trim())
    const { ids, names } = splitClassRefs(type, refs, source.slice(n.range.start, n.range.end))
    for (const name of names) normalizeClasses([name], 'class statement', line(n))
    for (const id of ids) {
      const target = byId.get(id)
      if (!target || !names.every((name) => target.raw.includes(name))) {
        throw new DiagramError(
          `"class ${id} ${names.join(',')}" has no effect. Define "${id}" before this line and check the spelling.`,
          line(n)
        )
      }
    }
  }

  return { elements, edges }
}

// ---------------------------------------------------------------- sequence

const RAW_COLOR = /^(#|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|var)\s*\()/i
const COMMON_COLORS = new Set(
  'red green blue yellow orange purple pink gray grey black white brown cyan magenta teal navy violet indigo gold silver aqua lime olive maroon lightblue lightgreen lightgray lightgrey lightyellow'.split(
    ' '
  )
)

function sequenceClasses(spec, where, line) {
  return normalizeClasses(
    spec.split('+').map((s) => s.trim()),
    where,
    line,
    (parts) => `join classes with a plus sign, for example "${where} :::${parts.join('+')}".`
  )
}

const seqHint = (keyword) =>
  `Use a shared class, for example "${keyword} :::erp${keyword === 'box' ? ' Title' : ''}". Available classes: ${classNames.join(', ')}.`

// Reads the classes on `box` and `rect` lines and returns source that Mermaid
// can parse without treating title words such as "Azure" as colors.
export function rewriteSequence(source, ast) {
  const edits = []
  const boxes = new Map()
  const rects = new Map()
  const elements = []

  for (const n of walk(ast)) {
    if (n.type !== 'Box' && n.type !== 'Rect') continue
    const start = n.range.start
    const head = /^(\s*)(box|rect)\b([^\n;]*)/i.exec(source.slice(start, n.range.end))
    if (!head) throw new Error(`Cannot read the "${n.type}" statement at offset ${start}.`)
    const keyword = head[2].toLowerCase()
    const arg = head[3].trim()
    const line = lineAt(source, start)
    const replace = (value) =>
      edits.push({
        start,
        end: start + head[0].length,
        value: `${head[1]}${keyword} ${value}`.trimEnd(),
      })

    if (RAW_COLOR.test(arg)) {
      throw new DiagramError(
        `Raw colors are not allowed on "${keyword}". ${seqHint(keyword)}`,
        line
      )
    }

    if (keyword === 'rect') {
      if (!arg) continue
      const spec = arg.replace(/^:::/, '')
      if (!spec.split('+').every((s) => isClass(s.trim()))) {
        throw new DiagramError(`Unknown highlight "${arg}" on "rect". ${seqHint('rect')}`, line)
      }
      const list = sequenceClasses(spec, 'rect', line)
      rects.set(n.id, list)
      elements.push({ id: n.id, classes: list })
      replace('')
      continue
    }

    let title = arg
    let list = []
    const lead = /^:::(\S+)\s*(.*)$/.exec(arg)
    const trail = /^(.*?)\s*:::(\S+)$/.exec(arg)
    if (lead || trail) {
      list = sequenceClasses(lead ? lead[1] : trail[2], 'box', line)
      title = (lead ? lead[2] : trail[1]).trim()
      if (title.includes(':::')) {
        throw new DiagramError(
          'Give "box" one class list. Join two classes with a plus sign, for example "box :::human+custom Title".',
          line
        )
      }
      boxes.set(n.id, list)
      elements.push({ id: n.id, classes: list })
    } else if (arg.includes(':::')) {
      throw new DiagramError(`Put the class right after "box". ${seqHint('box')}`, line)
    } else {
      const first = arg.split(/\s+/)[0]
      if (first.toLowerCase() === 'transparent') {
        title = arg.slice(first.length).trim()
      } else if (
        n.color &&
        (COMMON_COLORS.has(first) || (arg === first && first === first.toLowerCase()))
      ) {
        throw new DiagramError(
          `Raw color "${first}" is not allowed on "box". ${seqHint('box')} To keep the word as title text, write "box transparent ${arg}".`,
          line
        )
      }
    }
    replace(`transparent ${title}`)
  }

  let out = source
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, e.start) + e.value + out.slice(e.end)
  }
  return { source: out, boxes, rects, elements }
}

function* sequenceStatements(statements) {
  for (const s of statements) {
    yield s
    if (s.kind === 'rect') yield* sequenceStatements(s.statements)
    if (s.kind === 'fragment') {
      for (const section of s.sections) yield* sequenceStatements(section.statements)
    }
  }
}

// Maps the id of each statement that opens activation bars to the participants
// it activates, in drawing order.
export function activationOwners(model) {
  const owners = new Map()
  for (const s of sequenceStatements(model.statements)) {
    const list = []
    if (s.kind === 'activation' && s.active) list.push(s.participant)
    if (s.kind === 'message') {
      if (s.activation === 'activate') list.push(s.to)
      if (s.central === 'to' || s.central === 'both') list.push(s.to)
      if (s.central === 'from' || s.central === 'both') list.push(s.from)
    }
    if (list.length) owners.set(s.ast, list)
  }
  return owners
}

// ---------------------------------------------------------------- legend

// `%% legend erp: Standard F&O`, `%% legend human+custom: ...`, `%% legend off`.
export function readLegend(source, type) {
  const wording = new Map()
  let hidden = false
  const known = type === 'gantt' ? Object.keys(ganttTags) : type === 'timeline' ? [] : classNames
  const kinds =
    type === 'gantt' || type === 'timeline'
      ? []
      : ['flowchart', 'swimlane', 'block'].includes(type)
        ? edgeKinds
        : type === 'architecture' || type === 'c4'
          ? ['solid']
          : ['solid', 'dotted']

  source.split('\n').forEach((raw, i) => {
    const m = /^\s*%%\s*legend(?![\w-])(.*)$/i.exec(raw)
    if (!m) return
    const line = i + 1
    const body = m[1].trim()
    if (body === 'off') {
      hidden = true
      return
    }
    const entry = /^(\w+(?:\s*\+\s*\w+)*)\s*:\s*(.*)$/.exec(body)
    if (!entry || !entry[2].trim()) {
      throw new DiagramError(
        'Invalid legend comment. Write "%% legend <class>: <text>" or "%% legend off".',
        line
      )
    }
    const key = entry[1].replace(/\s+/g, '')
    let canonical = key
    if (!kinds.includes(key) && !known.includes(key)) {
      if (known === classNames && key.includes('+')) {
        canonical = classKey(normalizeClasses(key.split('+'), 'Legend', line))
      } else {
        const options = [...known, ...kinds]
        throw new DiagramError(
          options.length
            ? `Unknown legend key "${key}". Use one of: ${options.join(', ')}${known === classNames ? ', or a combination such as human+custom' : ''}.`
            : 'This diagram type has no legend entries.',
          line
        )
      }
    }
    if (wording.has(canonical))
      throw new DiagramError(`Legend key "${canonical}" is set twice.`, line)
    wording.set(canonical, entry[2].trim())
  })
  return { wording, hidden }
}

// ---------------------------------------------------------------- accessibility

// Mermaid's block syntax has no accTitle or accDescr, so they go in comments.
export function readAccessComments(source) {
  const read = (key) =>
    new RegExp(`^[ \\t]*%%[ \\t]*${key}[ \\t]*:[ \\t]*(.*)$`, 'm').exec(source)?.[1].trim()
  return { accTitle: read('accTitle') ?? '', accDescr: read('accDescr') ?? '' }
}
