// Shared house style for every Mermaid diagram on the blog.
// Colors live in css/mermaid.css. This file holds geometry, spacing, and the
// mapping from Mermaid's theme variables to the CSS tokens defined there.

import { readFileSync } from 'node:fs'
import path from 'node:path'

// contentlayer bundles this file into .contentlayer/.cache, so import.meta.url
// would point to the wrong folder. Both the build and the check script run from
// the repository root.
const fontTablePath = path.join(process.cwd(), 'lib', 'mermaid', 'outfit-font-table.json')

// Generated once from the Outfit variable font:
//   yarn mermaid font-table Outfit.ttf --weight 400,600 --family Outfit -o lib/mermaid/outfit-font-table.json
// CSS draws bold text at weight 600 to match.
export const loadFontTable = () => JSON.parse(readFileSync(fontTablePath, 'utf8'))

const FONT_FAMILY = 'Outfit, sans-serif'
export const CSS_FONT_FAMILY = 'var(--font-space-grotesk, Outfit), ui-sans-serif, sans-serif'

export const FONT_SIZE = 15
export const EDGE_FONT_SIZE = 13

// Width in px available inside the diagram frame on a desktop screen.
export const WIDTH_BUDGET = 820
// Diagrams up to this width still shrink to fit on desktop. Wider ones scroll.
export const WIDTH_LIMIT = 960
export const HEIGHT_LIMIT = 1400

export const geometry = {
  cornerRadius: 8,
  groupRadius: 12,
  edgeRadius: 10,
  box: { minWidth: 132, maxUniformWidth: 200, minHeight: 44, padX: 18, densePadX: 14, padY: 12 },
  diamond: { minWidth: 128, minHeight: 76, maxHeight: 120, slack: 14 },
  event: { diameter: 36 },
  group: { padding: 20, titleRoom: 8, gridTitleTop: 12 },
  lane: {
    header: 40,
    sideHeader: 40,
    gap: 12,
    minWidth: 120,
    padX: 18,
    padTop: 24,
    padBottom: 24,
    colGap: 32,
    rowGap: 30,
    boxPadY: 10,
  },
  state: { minWidth: 120, minHeight: 42, padX: 20, padY: 11 },
  er: { fontSize: 14, padX: 14, padY: 7, headerPad: 10 },
  block: {
    columnGap: 40,
    rowGap: 40,
    innerColumnGap: 28,
    innerRowGap: 28,
    titleTop: 14,
    titleGap: 14,
    capRoom: 16,
    parallelGap: 24,
  },
  architecture: {
    arrow: 9,
    labelGap: 8,
    labelWidth: 124,
    minWidth: 112,
    groupIcon: 24,
    groupLabelGap: 8,
    titleInset: 16,
    titleTop: 14,
    titleGap: 18,
    padding: { top: 24, right: 24, bottom: 24, left: 24 },
    // Share of a tile that the icon fills.
    glyph: 0.5,
    groupGlyph: 0.62,
    // The same for product logos, and for the light backing behind them.
    logo: 0.5625,
    logoPlate: 0.8125,
    groupLogo: 0.67,
    groupLogoPlate: 0.875,
    grid: {
      cellWidth: 160,
      // Two lines of text.
      labelHeight: 37.8,
      columnGap: 28,
      rowGap: 40,
      groupGap: 36,
      padX: 16,
      padY: 20,
      nest: 14,
      margin: 4,
      tagPadX: 8,
      tagPadY: 3,
      tagOffset: 10,
    },
  },
  c4: { titleInset: 20, titleDrop: 4 },
  timeline: { titleSize: 18 },
  gantt: { fontSize: 13, tickSize: 12, vertSize: 13 },
}

const C4_KINDS = ['person', 'system', 'container', 'component'].flatMap((kind) =>
  (kind === 'person' ? [kind] : [kind, `${kind}_db`, `${kind}_queue`]).flatMap((k) => [
    k,
    `external_${k}`,
  ])
)
const C4_PALETTE = ['Person', 'System', 'Container', 'Component'].flatMap((k) => [
  k,
  `External${k}`,
])

export const baseConfig = {
  theme: 'base',
  fontFamily: FONT_FAMILY,
  curve: 'rounded',
  themeVariables: {
    fontSize: `${FONT_SIZE}px`,
    strokeWidth: 1.5,
    clusterStrokeWidth: 1,
    radius: geometry.cornerRadius,
    diamondRadius: 8,
    dropShadow: 'none',
    arrowheadLength: 9,
    arrowheadWidth: 9,
    arrowheadGap: 2,
    nodePaddingX: 18,
    nodePaddingY: 12,
    stadiumPaddingX: 28,
    stadiumPaddingY: 22,
    subroutinePaddingX: 32,
    subroutinePaddingY: 24,
    cylinderPaddingX: 32,
    cylinderPaddingY: 18,
    hexagonPaddingX: 24,
    hexagonPaddingY: 24,
    leanPaddingX: 32,
    leanPaddingY: 24,
    oddPaddingX: 32,
    oddPaddingY: 24,
    circlePadding: 14,
    circleMinDiameter: 56,
    doubleCircleGap: 0,
    doubleCirclePadding: 7,
    actorRadius: geometry.cornerRadius,
    messageEndGap: 3,
    labelBoxExtraHeight: 6,
    stateChoiceRadius: 3,
    timelineScaleColors: 'false',
    timelineRadius: 0,
    timelineLabelOffset: 'padding',
    timelineEventLabelShift: 0,
  },
  flowchart: {
    curve: 'rounded',
    nodeSpacing: 36,
    rankSpacing: 48,
    padding: 12,
    wrappingWidth: 140,
    minNodeWidth: 0,
    diagramPadding: 4,
    groupTitlePosition: 'top-left',
    subGraphTitleMargin: { top: geometry.group.titleRoom },
  },
  swimlane: {
    curve: 'rounded',
    automaticLaneOrdering: false,
    ignoreCrossLaneEdges: true,
  },
  grid: {
    rowGap: 44,
    columnGap: 36,
    cellGap: 16,
    // layout.mjs applies the real padding, see gridGroup().
    containerPadding: 0,
    titleGap: 0,
    curve: 'rounded',
    edgeCornerRadius: geometry.edgeRadius,
  },
  sequence: {
    width: 132,
    height: 44,
    actorMargin: 44,
    diagramMarginX: 8,
    diagramMarginY: 8,
    boxMargin: 12,
    boxTextMargin: 4,
    noteMargin: 12,
    activationWidth: 10,
    labelBoxWidth: 52,
    labelBoxHeight: 20,
    actorFontSize: FONT_SIZE,
    actorFontWeight: 600,
    messageFontSize: 14,
    noteFontSize: 13,
    wrap: true,
    mirrorActors: false,
  },
  state: {
    curve: 'rounded',
    nodeSpacing: 40,
    rankSpacing: 48,
    wrappingWidth: 150,
    minNodeWidth: 100,
    groupTitlePosition: 'top-center',
  },
  er: {
    nodeSpacing: 60,
    rankSpacing: 84,
    entityPadding: 10,
    groupTitlePosition: 'top-left',
    minEntityWidth: 120,
    wrappingWidth: 200,
    diagramPadding: 4,
  },
  architecture: {
    iconSize: 64,
    padding: 24,
  },
  c4: {
    ...Object.fromEntries(C4_KINDS.map((k) => [`${k}FontSize`, FONT_SIZE])),
    width: 176,
    c4ShapePadding: 14,
    c4ShapeMargin: 28,
    c4ShapeInRow: 3,
    c4BoundaryInRow: 1,
    // Mermaid also uses these margins as the gap between boundaries.
    diagramMarginX: 8,
    diagramMarginY: 32,
    boundaryFontSize: EDGE_FONT_SIZE,
    messageFontSize: EDGE_FONT_SIZE,
  },
  timeline: {
    leftMargin: 20,
    padding: 4,
  },
  gantt: {
    useWidth: WIDTH_BUDGET,
    barHeight: 28,
    barGap: 8,
    rightPadding: 32,
    leftPadding: 120,
    gridLineStartPadding: 46,
    fontSize: geometry.gantt.fontSize,
    sectionFontSize: geometry.gantt.fontSize,
    numberSectionStyles: 4,
    axisFormat: '%b %-d',
    weekday: 'monday',
  },
}

// Defaults for denser diagrams. The author's settings override them.
export const DENSE_WRAPPING_WIDTH = 124
export const swimlaneConfig = {
  nodeSpacing: 20,
  rankSpacing: 40,
  wrappingWidth: DENSE_WRAPPING_WIDTH,
}
// Grid defaults for state and ER diagrams.
export const graphGridConfig = { containerPadding: 12, titleGap: 8 }

// Mermaid theme variable -> token in css/mermaid.css (without the --mm- prefix).
export const colorTokens = {
  background: 'bg',
  mainBkg: 'fill',
  primaryColor: 'fill',
  secondaryColor: 'fill',
  stateBkg: 'fill',
  actorBkg: 'fill',
  nodeBorder: 'stroke',
  primaryBorderColor: 'stroke',
  actorBorder: 'stroke',
  nodeTextColor: 'text',
  primaryTextColor: 'text',
  stateLabelColor: 'text',
  actorTextColor: 'text',
  textColor: 'ink',
  lineColor: 'line',
  guideLineColor: 'line',
  arrowheadColor: 'line',
  transitionColor: 'line',
  signalColor: 'line',
  signalTextColor: 'ink',
  actorLineColor: 'lifeline',
  sequenceNumberColor: 'on-accent',
  clusterBkg: 'group',
  tertiaryColor: 'group',
  canvasBkg: 'group',
  compositeBackground: 'group',
  altBackground: 'group-alt',
  compositeTitleBackground: 'group-head',
  clusterBorder: 'group-stroke',
  tertiaryBorderColor: 'group-stroke',
  titleColor: 'group-text',
  compositeTitleColor: 'group-text',
  edgeLabelBackground: 'label',
  flowchartEdgeLabelBackground: 'label',
  stateEdgeLabelBackground: 'label',
  erEdgeLabelBackground: 'label',
  flowchartEdgeLabelColor: 'label-text',
  transitionLabelColor: 'label-text',
  stateEdgeLabelColor: 'label-text',
  erEdgeLabelColor: 'label-text',
  rowOdd: 'row',
  rowEven: 'row-alt',
  erRowOddTextColor: 'ink',
  erRowEvenTextColor: 'ink',
  erMarkerFill: 'bg',
  noteBkgColor: 'note',
  noteBorderColor: 'note-stroke',
  noteTextColor: 'note-text',
  labelBoxBkgColor: 'group-head',
  labelBoxBorderColor: 'group-stroke',
  labelTextColor: 'group-text',
  loopTextColor: 'label-text',
  activationBkgColor: 'fill',
  activationBorderColor: 'stroke',
  rectBkgColor: 'group',
  sectionBkgColor: 'band',
  sectionBkgColor2: 'band',
  altSectionBkgColor: 'band-alt',
  excludeBkgColor: 'band-off',
  gridColor: 'grid',
  taskBkgColor: 'fill',
  taskBorderColor: 'stroke',
  activeTaskBkgColor: 'active-fill',
  activeTaskBorderColor: 'active-stroke',
  doneTaskBkgColor: 'done-fill',
  doneTaskBorderColor: 'done-stroke',
  critBkgColor: 'crit-fill',
  critBorderColor: 'crit-stroke',
  taskTextColor: 'text',
  taskTextDarkColor: 'text',
  critTextColor: 'text',
  taskTextOutsideColor: 'ink',
  vertLineColor: 'line',
  todayLineColor: 'line',
  blockEdgeLabelBackground: 'label',
  blockEdgeLabelColor: 'label-text',
  defaultLinkColor: 'line',
  archEdgeColor: 'line',
  archEdgeArrowColor: 'line',
  archGroupBorderColor: 'group-stroke',
  ...Object.fromEntries(
    C4_PALETTE.flatMap((k) => [
      [`c4${k}BgColor`, 'fill'],
      [`c4${k}BorderColor`, 'stroke'],
    ])
  ),
  c4ElementTextColor: 'text',
  c4ElementAltTextColor: 'text',
  c4BoundaryColor: 'group-text',
  c4RelationColor: 'line',
  c4EdgeLabelBackground: 'label',
  c4EdgeLabelColor: 'label-text',
  c4TitleColor: 'ink',
}
