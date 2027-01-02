// Regression tests for the diagram pipeline. Run with `yarn test:diagrams`.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { classNames } from './classes.mjs'
import { hasIcon } from './icons.mjs'
import { logoHref, logoNames, sanitizeLogo } from './logos.mjs'
import remarkMermaid from './remark-mermaid.mjs'
import { DiagramError, parseMeta, renderDiagram } from './render.mjs'
import { findMermaidBlocks, stripMermaid } from './source.mjs'
import { transformSvg } from './svg.mjs'
import { colorTokens } from './theme.mjs'

const withConfig = (config, body) => `---\nconfig:\n${config}\n---\n${body}`
const rejects = (source, pattern) =>
  assert.rejects(renderDiagram(source), (e) => e instanceof DiagramError && pattern.test(e.message))
const aria = (svg, name) => new RegExp(`aria-${name}="([^"]*)"`).exec(svg)?.[1]

test('finds fenced blocks in lists, quotes, and at the end of a file', () => {
  const md = [
    '```js',
    '```mermaid',
    '```',
    '```inline``` text',
    '- ```mermaid caption="One"',
    '  flowchart TB',
    '  ```',
    '> ~~~mermaid',
    '> gantt',
    '> ~~~',
    '```mermaid',
    'timeline',
  ].join('\n')
  assert.deepEqual(
    findMermaidBlocks(md).map((b) => [b.line, b.source]),
    [
      [5, 'flowchart TB'],
      [8, 'gantt'],
      [11, 'timeline'],
    ]
  )
  assert.equal(stripMermaid('a\n```mermaid caption="Cap"\nflowchart TB\n```\nb'), 'a\nCap\nb')
})

test('reads the caption option', () => {
  assert.deepEqual(parseMeta(`caption='Say "hi"'`), { caption: 'Say "hi"' })
  assert.throws(() => parseMeta('title="x"'), DiagramError)
})

test('every class and color token has CSS', () => {
  const css = readFileSync('css/mermaid.css', 'utf8')
  for (const name of classNames) {
    assert.match(css, new RegExp(`^\\.mm-c-${name}[,\\s]`, 'm'))
    assert.match(css, new RegExp(`^\\.dark \\.mm-c-${name}[,\\s]`, 'm'))
  }
  for (const token of new Set(Object.values(colorTokens))) {
    assert.ok(css.includes(`--mm-${token}:`), `--mm-${token} is missing`)
  }
})

test('rejects styling, links, and unknown settings', async () => {
  await rejects('flowchart TB\nclassDef x fill:red\na', /classDef/)
  await rejects(withConfig('  theme: dark', 'flowchart TB\na'), /"theme"/)
  await rejects('---\n"legend": x\n---\nflowchart TB\na', /front matter key "legend"/)
  await rejects('flowchart TB\na["<a href=\'https://example.com\'>x</a>"]', /Links/)
  await rejects('flowchart TB\na["`[x](https://example.com)`"]', /Links/)
  await rejects('flowchart TB\na e1@--> b\ne1@{ foo: 1 }', /per-edge styling/)
  await rejects('flowchart TB\ng@{ icon: "x" }\nsubgraph g\na\nend', /before the subgraph/)
  await rejects('stateDiagram\nstate C:::erp {\na-->b\n}', /has no effect/)
  await rejects('stateDiagram\na:::erp\na-->b', /has no effect/)
  await rejects('sequenceDiagram\nbox :::erp :::custom T\nparticipant a\nend', /plus sign/)
  await rejects(withConfig('  gantt:\n    weekday: someday', 'gantt\nA :2027-01-04, 3d'), /weekday/)
  await rejects(
    withConfig('  layout: grid\n  grid:\n    placements:\n      a: 5', 'stateDiagram\na-->b'),
    /grid\.placements\.a/
  )
  await rejects('flowchart TB', /empty/)
})

test('accepts valid input that resembles styling', async () => {
  await renderDiagram('---\ntitle: "a\nfoo: bar"\n---\nflowchart TB\na["style #123"]')
  await renderDiagram('flowchart TB\n%% legend-related note\na')
  await renderDiagram('stateDiagram\na:::erp --> b')
  const er = await renderDiagram('erDiagram\nA ||--o{ erp : has\nclass A erp,custom')
  assert.deepEqual(
    er.legend.map((l) => l.key),
    ['erp', 'custom']
  )
})

test('keeps accDescr when accTitle is missing', async () => {
  const source = 'flowchart TB\naccDescr: Only a description\na-->b'
  assert.equal(aria((await renderDiagram(source)).svg, 'label'), 'Only a description')
  const { svg } = await renderDiagram(source, { caption: 'Caption' })
  assert.equal(aria(svg, 'label'), 'Caption')
  assert.equal(aria(svg, 'description'), 'Only a description')
})

test('leaves author text alone when resolving theme variables', async () => {
  const { svg } = await renderDiagram('erDiagram\naccTitle: var(--_ff)\n"var(--_ff)"')
  assert.equal(aria(svg, 'label'), 'var(--_ff)')
  assert.ok(svg.includes('data-id="var(--_ff)"'))
})

test('colors every activation bar of a classed participant', async () => {
  const { svg } = await renderDiagram(
    'sequenceDiagram\nbox :::erp T\nparticipant a\nend\nb->>a: 1\nb->>+a: 2\na-->>-b: 3\nactivate a\nb->>a: 4\ndeactivate a'
  )
  const bars = svg.match(/<rect class="mm-activation[^"]*"/g)
  assert.equal(bars.length, 2)
  for (const bar of bars) assert.match(bar, /mm-c-erp/)
})

test('keeps explicit line breaks in narrow timeline columns', async () => {
  const { svg } = await renderDiagram(
    'timeline\nQ1 : Alpha beta gamma<br>delta epsilon zeta\nQ2 : a\nQ3 : a\nQ4 : b\nQ5 : c'
  )
  assert.ok(svg.includes('>gamma<'))
})

test('renders concurrently with stable output', async () => {
  const grid = withConfig(
    '  layout: grid\n  grid:\n    containerPadding: 40',
    'flowchart TB\nsubgraph G\na@{ row: 1, column: 1 }\nend'
  )
  const plain = grid.replace('40', '10')
  const alone = [await renderDiagram(grid), await renderDiagram(plain)]
  const together = await Promise.all([renderDiagram(grid), renderDiagram(plain)])
  assert.deepEqual(together, alone)
  assert.notEqual(alone[0].width, alone[1].width)
})

test('SVG post-processing refuses unexpected markup', () => {
  const wrap = (inner) => `<svg viewBox="0 0 10 10">${inner}</svg>`
  const run = (svg) => transformSvg(svg, { type: 'flowchart' })
  for (const bad of [
    wrap('<script>alert(1)</script>'),
    wrap('<g onclick="x()"/>'),
    wrap("<g class='x'/>"),
    wrap('<g style="fill:red"/>'),
    wrap('<rect fill="url(https://example.com/x)"/>'),
    wrap('<!-- x -->'),
    wrap('<g>'),
    `${wrap('')}<g/>`,
  ]) {
    assert.throws(() => run(bad), /Unexpected SVG/, bad)
  }
  assert.match(run(wrap('<title/><g/>')), /<g\/>/)
  const styled = transformSvg(
    '<svg viewBox="0 0 10 10" style="--_x:&quot;&gt;&lt;b&gt;"><g fill="var(--_x)"/></svg>',
    { type: 'flowchart' }
  )
  assert.ok(styled.includes('fill="&quot;&gt;&lt;b&gt;"'))
})

test('remark plugin reports the line in the source file', async () => {
  const tree = {
    type: 'root',
    children: [
      {
        type: 'code',
        lang: 'mermaid',
        value: 'flowchart TB\nclassDef x fill:red',
        position: { start: { line: 10 } },
      },
    ],
  }
  const file = { data: { rawDocumentData: { sourceFilePath: 'blog/post.mdx' } } }
  await assert.rejects(remarkMermaid()(tree, file), /data\/blog\/post\.mdx:12/)
})

test('block diagrams take classes and accessibility text', async () => {
  const d = await renderDiagram(
    'block\n%% accTitle: Layers\n%% accDescr: Two "layers"\ncolumns 2\nblock:g["Group"]:2\na b\nend\nc:2\ng --> c\na ==> b\nclass a,b human\nclass a custom\nclass g erp'
  )
  assert.equal(aria(d.svg, 'label'), 'Layers')
  assert.equal(aria(d.svg, 'description'), 'Two &quot;layers&quot;')
  assert.deepEqual(d.warnings, [])
  assert.match(d.svg, /class="mm-cluster mm-c-erp" data-id="g"/)
  assert.match(d.svg, /mm-c-human mm-dashed" data-id="a"/)
  assert.ok(d.svg.indexOf('mm-edge-thickness') < d.svg.indexOf('data-id="a"'))
  await rejects('block\na\nclass zz erp', /has no effect/)
  await rejects('block\na\nclassDef x fill:red', /classDef/)
  await rejects('block\naccTitle: T\na', /%% accTitle/)
  await rejects('block\na(("A"))', /shape is not supported/)
})

test('architecture diagrams take classes from comments', async () => {
  const d = await renderDiagram(
    'architecture\n%% class a,b human+custom\n%% class g erp\ngroup g(cloud)[G]\nservice a(server)[A] in g\nservice b"AI"[B] in g\nservice c[C]\na:R --> L:b\nb:B --> T:c'
  )
  assert.match(d.svg, /mm-architecture-group mm-cluster mm-c-erp/)
  assert.match(d.svg, /mm-architecture-service mm-c-human mm-dashed" data-id="service:a"/)
  assert.ok(d.svg.indexOf('mm-architecture-groups') < d.svg.indexOf('mm-architecture-edges'))
  assert.doesNotMatch(d.svg, /#087ebf|#fff/)
  await rejects('architecture\nservice a(logos:aws)[A]', /unknown icon/)
  await rejects('architecture\n%% class zz erp\nservice a(server)[A]', /"zz"/)
})

test('architecture diagrams on a grid keep fixed cells', async () => {
  const grid = (cells, body) =>
    withConfig(
      `  layout: grid\n  grid:\n    placements:\n${cells.map(([id, r, c]) => `      ${id}: { row: ${r}, column: ${c} }`).join('\n')}`,
      `architecture\naccTitle: T\naccDescr: D\n${body}`
    )
  const body =
    'group g(cloud)[G]\nservice a(mail)["<b>Mail</b><br/>Intake"] in g\nservice b(ai)[B] in g\nservice c(api)[C]\na:R --> L:b\nb:B -[Data]-> T:c'
  const cells = [
    ['a', 1, 1],
    ['b', 1, 3],
    ['c', 2, 3],
  ]
  const d = await renderDiagram(grid(cells, body))
  assert.deepEqual(d.warnings, [])
  assert.equal(d.svg.match(/mm-glyph/g).length, 4)
  assert.match(d.svg, /<g class="mm-edgeLabel">.*Data/)
  assert.doesNotMatch(d.svg, /rotate/)
  const at = (id) =>
    new RegExp(`data-id="service:${id}" transform="translate\\(([-\\d.]+),([-\\d.]+)`)
      .exec(d.svg)
      .slice(1)
      .map(Number)
  assert.equal(at('a')[1], at('b')[1])
  assert.equal(at('b')[0], at('c')[0])

  const blocked = await renderDiagram(
    grid([cells[0], cells[1], ['c', 1, 2]], body.replace('-[Data]->', '-->'))
  )
  assert.match(blocked.warnings.join(), /runs through "c"/)
  await rejects(grid(cells.slice(1), body), /"a"/)
  await rejects(grid([...cells, ['z', 3, 3]], body), /"z"/)
  await rejects(grid([cells[0], ['b', 1, 1], cells[2]], body), /share row 1/)
})

test('architecture diagrams mix product logos and line icons', async () => {
  const body = (g, a) =>
    `architecture\naccTitle: T\naccDescr: D\n%% class g erp+custom\n%% class a custom\ngroup g(${g})[G]\nservice a(${a})[A] in g\nservice b(mail)[B]\na:R --> L:b`
  const grid =
    '  layout: grid\n  grid:\n    placements:\n      a: { row: 1, column: 1 }\n      b: { row: 1, column: 2 }'
  for (const wrap of [(s) => s, (s) => withConfig(grid, s)]) {
    const plain = await renderDiagram(wrap(body('cloud', 'flow')))
    const d = await renderDiagram(wrap(body('azure', 'logic-apps')))
    assert.deepEqual(d.warnings, [])
    assert.deepEqual([d.width, d.height, d.legend], [plain.width, plain.height, plain.legend])
    assert.equal(d.svg.match(/<image class="mm-logo"/g).length, 2)
    assert.equal(d.svg.match(/mm-glyph/g).length, 1)
    // The tile keeps its class colors and stays a direct child for the dashed border.
    const tileThenLogo = (name) =>
      `<rect class="mm-tile"[^>]*fill="var\\(--mm-fill\\)" stroke="var\\(--mm-stroke\\)"[^>]*/><g aria-hidden="true"><rect class="mm-logo-plate"[^>]*/><image [^>]*href="${logoHref(name).replace(/\+/g, '\\+')}"[^>]*/>`
    assert.match(d.svg, new RegExp(`mm-c-erp mm-dashed"[^]*?${tileThenLogo('azure')}</g>`))
    assert.match(
      d.svg,
      new RegExp(`mm-c-custom mm-dashed" data-id="service:a"[^]*?${tileThenLogo('logic-apps')}</g>`)
    )
    // Gradients stay inside the image, so copies of the SVG cannot clash.
    assert.doesNotMatch(d.svg, /url\(|Gradient/)
    assert.ok((d.svg.match(/\sid="/g) ?? []).length <= 1)
  }
  assert.throws(
    () => transformSvg('<svg viewBox="0 0 9 9"><image href="x"/></svg>', { type: 'architecture' }),
    /Unexpected SVG/
  )
})

test('every product logo is safe, listed, and documented', () => {
  const { logos } = JSON.parse(readFileSync('lib/mermaid/logos/sources.json', 'utf8'))
  assert.deepEqual(logoNames(), Object.keys(logos).sort())
  const docs = '.cursor/skills/create-mermaid-diagram/diagram-types.md'
  const text = existsSync(docs) ? readFileSync(docs, 'utf8') : null
  for (const name of logoNames()) {
    assert.ok(!hasIcon(name), `${name} is also a line icon`)
    assert.match(logoHref(name), /^data:image\/(svg\+xml|png);base64,[A-Za-z0-9+/]+=*$/)
    const file = `lib/mermaid/logos/${name}.svg`
    if (existsSync(file)) {
      const svg = readFileSync(file, 'utf8').trim()
      assert.equal(sanitizeLogo(svg), svg, `${file} is not sanitized`)
    }
    if (text) assert.ok(text.includes(`\`${name}\``), `${name} is missing from ${docs}`)
  }
  const css = readFileSync('css/mermaid.css', 'utf8')
  assert.equal(css.match(/--mm-logo-plate:/g).length, 2)
})

test('logo import strips styles and refuses active content', () => {
  const wrap = (inner) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10">${inner}</svg>`
  assert.equal(
    sanitizeLogo(
      `<?xml version="1.0"?><!-- x -->${wrap('<title>T</title><style>.a{fill:url(\'#g\')}</style><path class=\'a\' style="opacity:.5" d="M0 0"/>')}`
    ),
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><path d="M0 0" fill="url(#g)" opacity=".5"/></svg>'
  )
  for (const bad of [
    '<script>alert(1)</script>',
    '<foreignObject/>',
    '<image href="#a"/>',
    '<g onclick="x()"/>',
    '<use href="https://example.com/x.svg#a"/>',
    '<rect fill="url(https://example.com/x)"/>',
    '<rect style="fill:url(data:image/svg+xml,x)"/>',
    '<rect fill="&#117;rl(x)"/>',
    '<style>@import "x";</style>',
    '<svg/>',
  ]) {
    assert.throws(() => sanitizeLogo(wrap(bad)), /Unsupported logo SVG/, bad)
  }
})

test('C4 diagrams take classes from tags', async () => {
  const d = await renderDiagram(
    'C4Container\nPerson(p, "P")\nSystem_Boundary(b, "B", $tags="erp") {\nContainer(c, "C", "T", "D", $tags="human+custom")\n}\nRel(p, c, "Uses")\nUpdateLayoutConfig($c4ShapeInRow="2")'
  )
  assert.match(d.svg, /mm-c4-boundary mm-cluster mm-c-erp/)
  assert.match(d.svg, /mm-c-human mm-dashed" data-id="c"/)
  assert.match(d.svg, /mm-c-human" data-id="p"/)
  await rejects(
    'C4Context\nSystem(a, "A")\nUpdateElementStyle(a, $bgColor="red")',
    /UpdateElementStyle/
  )
  await rejects('C4Context\nSystem(a, "A", $bgColor="red")', /bgColor/)
  await rejects('C4Context\nSystem(a, "A", $link="https://example.com")', /links/)
  await rejects('C4Context\nSystem(a, "A")\nRel(a, zz, "x")', /zz/)
})
