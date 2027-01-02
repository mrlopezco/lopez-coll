// Validates and renders one Mermaid diagram. Shared by the remark plugin and
// `yarn check:diagrams`.

import { createMermaid } from 'mermaid'
import gridLayouts from '@mermaid-js/layout-grid'
import { readArchGrid } from './arch-grid.mjs'
import { DiagramError, classKey, classNames, classes, edgeKinds, ganttTags } from './classes.mjs'
import { layoutPlugin, withLayoutState } from './layout.mjs'
import { readCaption } from './source.mjs'
import { addedHeight, transformSvg } from './svg.mjs'
import {
  DENSE_WRAPPING_WIDTH,
  HEIGHT_LIMIT,
  WIDTH_BUDGET,
  WIDTH_LIMIT,
  baseConfig,
  geometry,
  graphGridConfig,
  loadFontTable,
  swimlaneConfig,
} from './theme.mjs'
import {
  SUPPORTED_TYPES,
  activationOwners,
  checkConfig,
  checkFrontMatter,
  inspectModel,
  readAccessComments,
  readLegend,
  resolveType,
  rewriteSequence,
} from './validate.mjs'

export { DiagramError }

async function createInstance() {
  const mermaid = createMermaid()
  mermaid.initialize({
    ...baseConfig,
    deterministic: true,
    securityLevel: 'strict',
    fontTables: [loadFontTable()],
    output: { dataAst: false },
  })
  await mermaid.registerPlugins([gridLayouts, layoutPlugin])
  return mermaid
}

let instance
function getMermaid() {
  instance ??= createInstance().catch((error) => {
    instance = undefined
    throw error
  })
  return instance
}

// Parses `caption="..."` from the text after ```mermaid.
export function parseMeta(meta) {
  const rest = (meta ?? '').trim()
  if (!rest) return { caption: '' }
  const caption = readCaption(rest)
  if (caption === null) {
    throw new DiagramError(
      `Cannot read "${rest}" after \`\`\`mermaid. The only option is caption="Your caption".`
    )
  }
  return { caption }
}

function buildLegend(type, elements, edges, { wording, hidden }, warnings) {
  if (hidden) return []
  const order = type === 'gantt' ? Object.keys(ganttTags) : classNames
  const fallback = (key) => (type === 'gantt' ? ganttTags[key] : classes[key].legend)
  const used = new Set()
  for (const { classes: list } of elements) {
    if (!list.length) continue
    const key = classKey(list)
    if (list.length > 1 && wording.has(key)) used.add(key)
    else list.forEach((c) => used.add(c))
  }
  const rank = (key) => {
    const [main, extra] = key.split('+')
    return order.indexOf(main) * 2 + (extra ? 1 : 0)
  }
  const legend = [...used]
    .sort((a, b) => rank(a) - rank(b))
    .map((key) => ({ kind: 'class', key, label: wording.get(key) ?? fallback(key) }))
  for (const kind of edgeKinds) {
    if (wording.has(kind) && edges.has(kind)) {
      legend.push({ kind: 'edge', key: kind, label: wording.get(kind) })
    }
  }
  for (const key of wording.keys()) {
    if (!used.has(key) && !edges.has(key)) {
      warnings.push(`Legend key "${key}" is not used in this diagram.`)
    }
  }
  return legend
}

function syntaxHint(error, source) {
  if (error?.code !== 'SYNTAX' || !error.line) return ''
  const line = source.split('\n')[error.line - 1] ?? ''
  if (/:::\w+:::\w+/.test(line)) {
    return '\nHint: a node takes one :::class. Add the second class on its own line, for example "class <id> custom".'
  }
  if (/\}\s*:::/.test(line)) {
    return '\nHint: :::class cannot follow @{ }. Apply the class on a separate line, for example "class <id> erp".'
  }
  if (
    /^\s*block/.test(source.replace(/^(---[\s\S]*?---\s*)/, '')) &&
    /^\s*acc(Title|Descr)/.test(line)
  ) {
    return '\nHint: in block diagrams, write these as comments: "%% accTitle: Title" and "%% accDescr: Description".'
  }
  if (/^\s*block/.test(source) && /:::/.test(line)) {
    return '\nHint: block diagrams take classes on their own line, for example "class <id> erp".'
  }
  if (/^\s*sequenceDiagram/m.test(source) && /\w:::\w/.test(line)) {
    return '\nHint: sequence participants take no class. Put them in a group such as "box :::erp Title".'
  }
  return ''
}

function translate(error, source = '') {
  if (error instanceof DiagramError) return error
  if (error?.cause instanceof DiagramError) return error.cause
  if (error?.name !== 'MermaidError') return error
  if (error.code === 'UNSUPPORTED_DIAGRAM') {
    return new DiagramError(
      `No diagram type found. Start the diagram with one of: ${SUPPORTED_TYPES}.`
    )
  }
  const kind = error.code === 'SYNTAX' ? 'Mermaid syntax error' : `Mermaid error (${error.code})`
  return new DiagramError(`${kind}. ${error.message}${syntaxHint(error, source)}`, error.line, {
    cause: error,
  })
}

// A fixed instant keeps gantt output stable between builds. The today line is
// dropped in layout.mjs.
const FIXED_NOW = Date.UTC(2026, 0, 1)

// These warnings mean the schedule is wrong, so they stop the build.
const FATAL_WARNINGS = new Set([
  'GANTT_UNKNOWN_TASK',
  'GANTT_BAD_DURATION',
  'GANTT_UNRESOLVED_TASK',
])

// Loads what the diagram needs, then draws it in one synchronous step so that
// the layout hook sees this render's `state`.
async function draw(mermaid, id, source, config, state = {}) {
  const options = { now: FIXED_NOW, ...(config ? { config } : {}) }
  await mermaid.prepare(source, options)
  const result = withLayoutState(state, () => mermaid.renderSync(source, { ...options, id }))
  if (!state.adjusted) {
    throw new Error(
      'Mermaid did not run the house layout hook. Update lib/mermaid for this Mermaid version.'
    )
  }
  return { ...result, state }
}

// Per-type overrides of Mermaid's config and inputs for the layout hook.
function layoutSettings(type, config, model) {
  const state = {}
  if (type === 'swimlane') {
    // Authors who tune Mermaid's lane settings get Mermaid's own row assignment.
    state.ownLanes = Boolean(config.swimlane)
    state.laneRowGap = config.flowchart?.rankSpacing
    return { state, config: { flowchart: { ...swimlaneConfig, ...config.flowchart } } }
  }
  if (type === 'timeline') {
    state.timelineText = new Map(
      model.periods.flatMap((p) => [p, ...p.events]).map((item) => [item.ast, item.text])
    )
  }
  if (type === 'architecture') {
    state.archText = new Map(model.services.map((s) => [s.id, s.title]))
    state.archIcons = new Set(model.groups.filter((g) => g.icon !== undefined).map((g) => g.id))
    state.archGrid = readArchGrid(config, model)
    state.archTitle = config.groupTitlePosition
    return { state }
  }
  if (config.layout !== 'grid') return { state }
  if (type === 'flowchart') {
    state.gridPadding = config.grid?.containerPadding ?? geometry.group.padding
    return {
      state,
      config: {
        flowchart: { wrappingWidth: DENSE_WRAPPING_WIDTH, ...config.flowchart },
        grid: { containerPadding: 0 },
      },
    }
  }
  return {
    state,
    config: {
      grid: {
        containerPadding: config.grid?.containerPadding ?? graphGridConfig.containerPadding,
        titleGap: config.grid?.titleGap ?? graphGridConfig.titleGap,
      },
    },
  }
}

async function drawGantt(mermaid, id, source) {
  // A first pass measures the section labels, which set the left margin.
  const probe = await draw(mermaid, id, source)
  const fatal = probe.warnings.find((w) => FATAL_WARNINGS.has(w.code))
  if (fatal) throw new DiagramError(fatal.message.replace(/: the task .*$/, '.'))
  const leftPadding = Math.ceil(Math.max(28, (probe.state.ganttLabel ?? 0) + 36))
  return draw(mermaid, id, source, { gantt: { leftPadding } })
}

function architectureInfo(model, state) {
  return {
    icons: new Map(
      [...model.groups, ...model.services]
        .filter((item) => item.icon !== undefined)
        .map((item) => [item.astId, item.icon])
    ),
    tags: state.tags,
  }
}

function sequenceInfo(model, seq) {
  const participants = new Map()
  for (const box of model.boxes) {
    const list = seq.boxes.get(box.ast)
    if (list) box.participants.forEach((p) => participants.set(p, list))
  }
  return { boxes: seq.boxes, rects: seq.rects, participants, activations: activationOwners(model) }
}

// Icons are checked in validate.mjs and drawn in svg.mjs. The house grid
// layout replaces Mermaid's placement.
const IGNORED_WARNINGS = new Set(['SWIMLANE_NESTED_LANE', 'ICON_NOT_RENDERED'])
const GRID_IGNORED = new Set(['ARCHITECTURE_PLACEMENT_IGNORED', 'ARCHITECTURE_EDGE_NOT_DRAWN'])

function collectWarnings(type, result, model) {
  const warnings = [
    ...(result.state.warnings ?? []),
    ...new Set(
      result.warnings
        .filter(
          (w) =>
            !IGNORED_WARNINGS.has(w.code) && !(result.state.archGrid && GRID_IGNORED.has(w.code))
        )
        .map((w) =>
          w.code === 'HTML_NOT_RENDERED'
            ? 'Some HTML in a label is shown as plain text. Use <br/>, <b>, or <i> only.'
            : `${w.message} (${w.code})`
        )
    ),
  ]
  if (type === 'swimlane' && result.svg.includes('data-id="__swimlane_default__"')) {
    warnings.push('Some nodes are outside every lane. Move each node into a subgraph.')
  }
  if (!model.accTitle || !model.accDescr) {
    warnings.push(
      type === 'block'
        ? 'Add "%% accTitle: ..." and "%% accDescr: ..." comments so screen readers can describe the diagram.'
        : 'Add accTitle and accDescr so screen readers can describe the diagram.'
    )
  }
  return warnings
}

function sizeWarnings(width, height) {
  const size = []
  if (width > WIDTH_LIMIT) {
    size.push(
      `Diagram is ${width}px wide, over the ${WIDTH_LIMIT}px limit. Readers will have to scroll sideways even on desktop. Aim for ${WIDTH_BUDGET}px.`
    )
  } else if (width > WIDTH_BUDGET) {
    size.push(
      `Diagram is ${width}px wide, over the ${WIDTH_BUDGET}px budget. It will be scaled down on desktop.`
    )
  }
  if (height > HEIGHT_LIMIT) {
    size.push(
      `Diagram is ${height}px tall, over the ${HEIGHT_LIMIT}px guideline. Consider splitting it.`
    )
  }
  return size
}

export async function renderDiagram(input, { id = 'mm', caption = '' } = {}) {
  const mermaid = await getMermaid()
  const source = input.replace(/\r\n?/g, '\n')
  try {
    if (!source.trim()) throw new DiagramError('The mermaid block is empty.')

    const type = resolveType(mermaid.detectType(source))
    // Only parse() reports the author's own settings, apart from the defaults.
    const parsed = await mermaid.parse(source)
    const config = parsed.config ?? {}
    checkConfig(config, parsed.warnings ?? [], type)
    checkFrontMatter(source)

    const { parse } = await mermaid.prepare(source)
    const model = type === 'block' ? { ...parse.model, ...readAccessComments(source) } : parse.model
    const legendSpec = readLegend(source, type)
    const inspected = inspectModel({ type, source, parse, config })
    const seq = type === 'sequence' ? rewriteSequence(source, parse.ast) : null
    const elements = seq ? seq.elements : inspected.elements

    const settings = layoutSettings(type, config, model)
    const result =
      type === 'gantt'
        ? await drawGantt(mermaid, id, source)
        : await draw(mermaid, id, seq ? seq.source : source, settings.config, settings.state)

    const title = model.accTitle || caption || model.title
    const svg = transformSvg(result.svg, {
      type,
      title,
      ...(type === 'block' ? { description: model.accDescr } : {}),
      ...(seq ? sequenceInfo(model, seq) : {}),
      ...(type === 'architecture' ? architectureInfo(model, result.state) : {}),
      shapes: result.state.shapes,
      iconSize: result.state.iconSize,
      classes: new Map(elements.filter((e) => e.classes.length).map((e) => [e.id, e.classes])),
    })
    const warnings = collectWarnings(type, result, model)
    const legend = buildLegend(type, elements, inspected.edges, legendSpec, warnings)
    const width = Math.ceil(result.width)
    const height = Math.ceil(result.height + addedHeight(result.svg, type))

    return {
      type,
      svg,
      width,
      height,
      legend,
      warnings,
      size: sizeWarnings(width, height),
      title: title || 'Diagram',
    }
  } catch (error) {
    throw translate(error, source)
  }
}
