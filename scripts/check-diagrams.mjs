// Validates every Mermaid diagram with the same code the content build uses.
// Usage: yarn check:diagrams [file ...] [--strict]

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { DiagramError, parseMeta, renderDiagram } from '../lib/mermaid/render.mjs'
import { findMermaidBlocks } from '../lib/mermaid/source.mjs'

const args = process.argv.slice(2)
const strict = args.includes('--strict')
const targets = args.filter((a) => a !== '--strict')

function fail(message) {
  console.error(message)
  process.exit(1)
}

function list(target) {
  if (!existsSync(target)) return []
  if (!statSync(target).isDirectory()) return [target]
  return readdirSync(target)
    .sort()
    .flatMap((name) => list(path.join(target, name)))
    .filter((f) => /\.(mdx?|mmd)$/.test(f))
}

// .cursor is excluded from Docker builds, so the skill templates are optional.
const roots = targets.length ? targets : ['data', '.cursor/skills/create-mermaid-diagram']
for (const t of targets.length ? targets : ['data']) {
  if (t.startsWith('--'))
    fail(`Unknown option: ${t}. Usage: yarn check:diagrams [file ...] [--strict]`)
  if (!existsSync(t)) fail(`File not found: ${t}`)
}
const files = roots.flatMap(list)

let count = 0
let errors = 0
let warnings = 0

for (const file of files) {
  const content = readFileSync(file, 'utf8')
  const blocks = file.endsWith('.mmd')
    ? [{ line: 0, meta: '', source: content }]
    : findMermaidBlocks(content)
  for (const block of blocks) {
    count++
    const at = `${file}:${Math.max(1, block.line)}`
    try {
      const { caption } = parseMeta(block.meta)
      const d = await renderDiagram(block.source, { caption })
      const notes = [...d.warnings, ...d.size]
      warnings += notes.length
      console.log(`${notes.length ? 'WARN' : 'OK  '}  ${at}  ${d.type}  ${d.width}x${d.height}px`)
      for (const n of notes) console.log(`      - ${n}`)
    } catch (error) {
      errors++
      const where = error.line ? `${file}:${block.line + error.line}` : at
      // Unexpected errors are bugs in the renderer, so show where they came from.
      const detail = error instanceof DiagramError ? error.message : (error?.stack ?? error)
      console.error(`ERROR ${where}\n      ${String(detail).replace(/\n/g, '\n      ')}`)
    }
  }
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
console.log(
  count
    ? `\n${plural(count, 'diagram')} checked: ${plural(errors, 'error')}, ${plural(warnings, 'warning')}.`
    : 'No Mermaid diagrams found.'
)
// Setting the exit code lets pending output flush.
if (errors || (strict && warnings)) process.exitCode = 1
